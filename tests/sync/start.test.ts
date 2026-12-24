// Sync start, and every way iCloud can be unavailable.
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../../lib/db/import';
import { readLibrary } from '../../lib/db/read';
import * as W from '../../lib/db/write';
import { getState } from '../../lib/sync/clock';
import { deviceId, startSync, syncOnce } from '../../lib/sync/engine';
import { device, FakeCloud } from '../helpers/cloud';
import { memoryDb, seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
const queued = (db: ReturnType<typeof memoryDb>) => db.getAllSync<{ n: number }>('SELECT COUNT(*) AS n FROM sync_outbox', [])[0].n;

describe('startSync', () => {
  test('a device gets an id once and keeps it', async () => {
    const { transport } = new FakeCloud().connect();
    const db = memoryDb();
    expect(await startSync(db, transport)).toBeNull();
    const id = deviceId(db);
    expect(id).toMatch(/^d/);
    await startSync(db, transport);
    expect(deviceId(db)).toBe(id);
  });

  test('remembers which iCloud account this library belongs to', async () => {
    const { transport } = new FakeCloud().connect('user-7');
    const db = memoryDb();
    await startSync(db, transport, 'phone');
    expect(getState(db, 'account')).toBe('user-7');
  });

  test('a given device name is used, but never replaces an existing id', async () => {
    const { transport } = new FakeCloud().connect();
    const db = memoryDb();
    await startSync(db, transport, 'phone');
    await startSync(db, transport, 'other');
    expect(deviceId(db)).toBe('phone');
  });
});

describe('iCloud off or not signed in', () => {
  test('no iCloud account: stays local, contacts nothing, keeps every change queued', async () => {
    const cloud = new FakeCloud();
    const phone = device(cloud, 'phone');
    phone.link.status = 'noAccount';
    importLibrary(phone.db, seed());
    const before = readLibrary(phone.db);
    expect(await phone.sync(T)).toMatchObject({ state: 'noAccount', pushed: 0, pulled: 0 });
    expect(cloud.calls.fetch + cloud.calls.save).toBe(0);
    expect(readLibrary(phone.db)).toEqual(before);
    expect(queued(phone.db)).toBeGreaterThan(0);
  });

  test('signing in later sends everything logged while signed out', async () => {
    const cloud = new FakeCloud();
    const phone = device(cloud, 'phone');
    phone.link.status = 'noAccount';
    importLibrary(phone.db, seed());
    await phone.sync(T);
    phone.link.status = 'available';
    expect(await phone.sync(T + 1000)).toMatchObject({ state: 'synced', waiting: 0 });
    expect([...cloud.records.keys()].filter((k) => k.startsWith('session:'))).toHaveLength(4);
  });

  test('restricted (parental controls, managed device) is reported as such', async () => {
    const phone = device(new FakeCloud(), 'phone');
    phone.link.status = 'restricted';
    expect((await phone.sync(T)).state).toBe('restricted');
  });

  test('iCloud temporarily unavailable (needs the password again) is its own state, not offline', async () => {
    const phone = device(new FakeCloud(), 'phone');
    phone.link.status = 'temporarilyUnavailable';
    expect((await phone.sync(T)).state).toBe('unavailable');
  });

  test('iOS could not determine the account: offline, tried again next round', async () => {
    const phone = device(new FakeCloud(), 'phone');
    phone.link.status = 'couldNotDetermine';
    expect((await phone.sync(T)).state).toBe('offline');
    phone.link.status = 'available';
    expect((await phone.sync(T + 1000)).state).toBe('synced');
  });

  test('the account check itself failing counts as offline, and nothing breaks', async () => {
    const phone = device(new FakeCloud(), 'phone');
    phone.link.online = false;
    W.addBook(phone.db, { id: 'a', title: 'A' });
    expect(await phone.sync(T)).toMatchObject({ state: 'offline', waiting: 1 });
  });

  test('a different iCloud account on the same device stops sync; nothing is mixed in', async () => {
    const cloud = new FakeCloud();
    const phone = device(cloud, 'phone');
    importLibrary(phone.db, seed());
    await phone.sync(T);
    const theirs = cloud.connect('user-2').transport;
    W.addBook(phone.db, { id: 'private', title: 'Mine Alone' });
    const report = await syncOnce(phone.db, theirs, T + 1000);
    expect(report.state).toBe('accountChanged');
    expect(cloud.records.has('book:private')).toBe(false);
  });
});

// The native module codes each CloudKit failure; Expo wraps the reason in its own sentence.
const coded = (code: string, reason: string) => Object.assign(new Error(`Calling the 'account' function has failed\n→ Caused by: ${reason}`), { code });

describe('CloudKit failures are told apart, never all shown as offline', () => {
  test('a container or entitlement problem is notSetUp, with CloudKit’s words and nothing lost', async () => {
    const phone = device(new FakeCloud(), 'phone');
    W.addBook(phone.db, { id: 'a', title: 'A' });
    phone.link.fail = coded('CLOUD_NOT_SET_UP', 'Bad Container');
    expect(await phone.sync(T)).toMatchObject({ state: 'notSetUp', error: 'Bad Container', waiting: 1 });
    phone.link.fail = null;
    expect(await phone.sync(T + 1000)).toMatchObject({ state: 'synced', waiting: 0 });
  });

  test('not authenticated from CloudKit is noAccount', async () => {
    const phone = device(new FakeCloud(), 'phone');
    phone.link.fail = coded('CLOUD_NO_ACCOUNT', 'No iCloud account is configured');
    expect((await phone.sync(T)).state).toBe('noAccount');
  });

  test('a coded network failure is offline', async () => {
    const phone = device(new FakeCloud(), 'phone');
    phone.link.fail = coded('CLOUD_OFFLINE', 'The Internet connection appears to be offline.');
    expect(await phone.sync(T)).toMatchObject({ state: 'offline' });
  });

  test('any other CloudKit refusal is failed, with its reason', async () => {
    const phone = device(new FakeCloud(), 'phone');
    await phone.sync(T);
    phone.transport.fetch = async () => {
      throw coded('CLOUD_FAILED', 'Server rejected request');
    };
    expect(await phone.sync(T + 1000)).toMatchObject({ state: 'failed', error: 'Server rejected request' });
  });

  test('a record CloudKit refuses (no schema in Production, say) shows as partial with the reason', async () => {
    const phone = device(new FakeCloud(), 'phone');
    W.addBook(phone.db, { id: 'a', title: 'A' });
    phone.link.failSave.add('book:a');
    expect(await phone.sync(T)).toMatchObject({ state: 'partial', waiting: 1, error: 'zone busy' });
  });
});
