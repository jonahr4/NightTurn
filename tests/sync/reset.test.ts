// iCloud losing the zone (iCloud data reset, or the app's data deleted in Settings): every
// device sends its library again, and the merge still picks the same winners.
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../../lib/db/import';
import { readLibrary } from '../../lib/db/read';
import * as W from '../../lib/db/write';
import { stampChanges } from '../../lib/sync/clock';
import { resetSync, syncOnce } from '../../lib/sync/engine';
import type { Transport } from '../../lib/sync/types';
import { device, FakeCloud, settle, snapshot } from '../helpers/cloud';
import { memoryDb, seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
const HOUR = 3_600_000;
type Dev = ReturnType<typeof device>;
const b1 = (d: Dev) => readLibrary(d.db).books.find((b) => b.id === 'b1')!;
const edit = (d: Dev, clock: number, f: () => void) => {
  f();
  stampChanges(d.db, clock);
};

async function phoneAndIpad() {
  const cloud = new FakeCloud();
  const phone = device(cloud, 'phone');
  const ipad = device(cloud, 'ipad');
  importLibrary(phone.db, seed());
  await settle([phone, ipad], T);
  return { cloud, phone, ipad };
}

describe('zone reset', () => {
  test('after a wipe the next sync sends the whole library back up', async () => {
    const { cloud, phone } = await phoneAndIpad();
    const before = snapshot(phone.db);
    cloud.wipe();
    const report = await phone.sync(T + HOUR);
    expect(report.state).toBe('synced');
    expect(snapshot(phone.db)).toEqual(before);
    const fresh = device(cloud, 'mac');
    await fresh.sync(T + 2 * HOUR);
    expect(snapshot(fresh.db)).toEqual(before);
  });

  test('both devices resetting still agree, and the later edit still wins', async () => {
    const { cloud, phone, ipad } = await phoneAndIpad();
    edit(phone, T + HOUR, () => W.updateBook(phone.db, 'b1', { title: 'Red Rising (phone)' }));
    await phone.sync(T + HOUR);
    await ipad.sync(T + HOUR);
    // The iPad edits after seeing the phone's change, then the zone goes.
    edit(ipad, T + 2 * HOUR, () => W.updateBook(ipad.db, 'b1', { title: 'Red Rising (ipad)' }));
    cloud.wipe();
    await settle([phone, ipad], T + 3 * HOUR);
    expect(b1(phone).title).toBe('Red Rising (ipad)');
    expect(snapshot(phone.db)).toEqual(snapshot(ipad.db));
  });

  test('a session deleted before the wipe stays deleted on a device that missed it', async () => {
    const { cloud, phone, ipad } = await phoneAndIpad();
    const victim = readLibrary(phone.db).sessions[0].id;
    ipad.link.online = false;
    edit(phone, T + HOUR, () => W.deleteSession(phone.db, victim));
    await phone.sync(T + HOUR);
    cloud.wipe();
    ipad.link.online = true;
    await settle([phone, ipad], T + 2 * HOUR);
    expect(readLibrary(ipad.db).sessions.map((s) => s.id)).not.toContain(victim);
    expect(snapshot(phone.db)).toEqual(snapshot(ipad.db));
  });

  test('a reset never touches what is stored locally', async () => {
    const { phone } = await phoneAndIpad();
    const before = snapshot(phone.db);
    resetSync(phone.db);
    expect(snapshot(phone.db)).toEqual(before);
    const queued = phone.db.getAllSync<{ kind: string }>('SELECT kind FROM sync_outbox', []);
    expect(queued.filter((q) => q.kind === 'book')).toHaveLength(3);
    expect(queued.filter((q) => q.kind === 'session')).toHaveLength(4);
  });

  test('a zone that keeps vanishing gives up as offline instead of looping', async () => {
    const db = memoryDb();
    importLibrary(db, seed());
    let fetches = 0;
    const broken: Transport = {
      account: async () => ({ status: 'available', user: 'u' }),
      fetch: async () => {
        fetches++;
        throw Object.assign(new Error('gone'), { code: 'ZONE_RESET' });
      },
      save: async () => [],
    };
    const report = await syncOnce(db, broken, T, 'phone');
    expect(report.state).toBe('offline');
    expect(fetches).toBe(2);
    expect(report.waiting).toBeGreaterThan(0);
  });
});
