// Change push: local changes up to iCloud.
import { describe, expect, test } from '@jest/globals';
import { one } from '../../lib/db/driver';
import { importLibrary } from '../../lib/db/import';
import * as W from '../../lib/db/write';
import { pushChanges, startSync } from '../../lib/sync/engine';
import { device, FakeCloud } from '../helpers/cloud';
import { seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
type Dev = ReturnType<typeof device>;
const queued = (d: Dev) => d.db.getAllSync<{ kind: string; id: string }>('SELECT kind, id FROM sync_outbox ORDER BY kind, id', []);
const ready = async (cloud = new FakeCloud(), name = 'phone') => {
  const d = device(cloud, name);
  await startSync(d.db, d.transport, name);
  return { cloud, d };
};

describe('pushChanges', () => {
  test('sends each change once and empties the queue', async () => {
    const { cloud, d } = await ready();
    importLibrary(d.db, seed());
    const out = await pushChanges(d.db, d.transport, T);
    expect(out).toEqual({ pushed: 8, failed: 0 });
    expect(queued(d)).toEqual([]);
    expect(cloud.records.get('book:b1')).toMatchObject({ version: T, device: 'phone', deleted: false });
  });

  test('a deletion goes up as a tombstone', async () => {
    const { cloud, d } = await ready();
    W.addBook(d.db, { id: 'x', title: 'Gone Soon' });
    await pushChanges(d.db, d.transport, T);
    W.deleteBook(d.db, 'x');
    await pushChanges(d.db, d.transport, T + 1000);
    expect(cloud.records.get('book:x')).toMatchObject({ deleted: true, version: T + 1000 });
  });

  test('with nothing changed, nothing is sent', async () => {
    const { cloud, d } = await ready();
    expect(await pushChanges(d.db, d.transport, T)).toEqual({ pushed: 0, failed: 0 });
    expect(cloud.calls.save).toBe(0);
  });

  test('partial failure: the rest go up, the failed one waits and goes next time', async () => {
    const { cloud, d } = await ready();
    importLibrary(d.db, seed());
    d.link.failSave.add('book:b2');
    expect(await pushChanges(d.db, d.transport, T)).toEqual({ pushed: 7, failed: 1, error: 'zone busy' });
    expect(queued(d)).toEqual([{ kind: 'book', id: 'b2' }]);
    d.link.failSave.clear();
    expect(await pushChanges(d.db, d.transport, T + 1000)).toEqual({ pushed: 1, failed: 0, error: undefined });
    expect(cloud.records.has('book:b2')).toBe(true);
  });

  test('offline: the save throws and every change stays queued', async () => {
    const { d } = await ready();
    W.addBook(d.db, { id: 'x', title: 'Offline Add' });
    d.link.online = false;
    await expect(pushChanges(d.db, d.transport, T)).rejects.toThrow();
    expect(queued(d)).toEqual([{ kind: 'book', id: 'x' }]);
  });

  test('a change made while the push was in flight stays queued', async () => {
    const { d } = await ready();
    W.addBook(d.db, { id: 'x', title: 'First' });
    const save = d.transport.save;
    d.transport.save = async (records) => {
      W.updateBook(d.db, 'x', { title: 'Second' });
      return save(records);
    };
    await pushChanges(d.db, d.transport, T, 1);
    expect(queued(d)).toEqual([{ kind: 'book', id: 'x' }]);
  });

  test('a server copy that moved on is resolved, then our newer edit goes up', async () => {
    const cloud = new FakeCloud();
    const { d: phone } = await ready(cloud, 'phone');
    const { d: ipad } = await ready(cloud, 'ipad');
    W.addBook(phone.db, { id: 'x', title: 'Shared' });
    await pushChanges(phone.db, phone.transport, T);
    // The iPad never fetched, so it has no tag for x: its save conflicts.
    W.addBook(ipad.db, { id: 'x', title: 'Shared, from the iPad' });
    const out = await pushChanges(ipad.db, ipad.transport, T + 5000);
    expect(out.pushed).toBe(1);
    expect(cloud.records.get('book:x')!.fields!.title).toBe('Shared, from the iPad');
    expect(one(ipad.db, 'SELECT 1 AS x FROM sync_outbox')).toBeUndefined();
  });

  test('a conflict lost to a newer server copy takes the server copy', async () => {
    const cloud = new FakeCloud();
    const { d: phone } = await ready(cloud, 'phone');
    const { d: ipad } = await ready(cloud, 'ipad');
    W.addBook(ipad.db, { id: 'x', title: 'Older, iPad' });
    W.addBook(phone.db, { id: 'x', title: 'Newer, phone' });
    await pushChanges(phone.db, phone.transport, T + 5000);
    await pushChanges(ipad.db, ipad.transport, T);
    expect(cloud.records.get('book:x')!.fields!.title).toBe('Newer, phone');
    expect(one<{ title: string }>(ipad.db, "SELECT title FROM books WHERE id = 'x'")!.title).toBe('Newer, phone');
  });
});
