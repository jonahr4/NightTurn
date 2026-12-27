// Change pull: what changed elsewhere, into this library.
import { describe, expect, test } from '@jest/globals';
import { dayOf } from '../../lib/dates';
import { importLibrary } from '../../lib/db/import';
import { readLibrary } from '../../lib/db/read';
import * as W from '../../lib/db/write';
import { getState } from '../../lib/sync/clock';
import { pullChanges, receiveAll, startSync } from '../../lib/sync/engine';
import { readRecord } from '../../lib/sync/records';
import { device, FakeCloud } from '../helpers/cloud';
import { seed } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
const inbox = (d: ReturnType<typeof device>) => d.db.getAllSync<{ kind: string; id: string; error: string }>('SELECT kind, id, error FROM sync_inbox', []);

async function pair() {
  const cloud = new FakeCloud();
  const phone = device(cloud, 'phone');
  const ipad = device(cloud, 'ipad');
  importLibrary(phone.db, seed());
  await phone.sync(T);
  await startSync(ipad.db, ipad.transport, 'ipad');
  return { cloud, phone, ipad };
}

describe('pullChanges', () => {
  test("a new device receives the whole library", async () => {
    const { phone, ipad } = await pair();
    expect(await pullChanges(ipad.db, ipad.transport, T)).toBe(8);
    expect(readLibrary(ipad.db)).toEqual(readLibrary(phone.db));
  });

  test('only what changed since the last pull comes down', async () => {
    const { phone, ipad, cloud } = await pair();
    await pullChanges(ipad.db, ipad.transport, T);
    W.setGoals(phone.db, 50, 20);
    await phone.sync(T + 1000);
    expect(await pullChanges(ipad.db, ipad.transport, T + 2000)).toBe(1);
    expect(readLibrary(ipad.db).settings.goals).toEqual({ books_year: 50, pages_day: 20, year: Number(dayOf().slice(0, 4)) });
    expect(getState(ipad.db, 'token')).toBe(`0:${cloud.seq}`);
  });

  test('pulled changes are not sent back up', async () => {
    const { ipad } = await pair();
    await pullChanges(ipad.db, ipad.transport, T);
    expect(ipad.db.getAllSync('SELECT * FROM sync_outbox', [])).toEqual([]);
  });

  test('pages: a long history arrives over several fetches', async () => {
    const { ipad, cloud, phone } = await pair();
    cloud.pageSize = 3;
    expect(await pullChanges(ipad.db, ipad.transport, T)).toBe(8);
    expect(cloud.calls.fetch).toBeGreaterThanOrEqual(3);
    expect(readLibrary(ipad.db)).toEqual(readLibrary(phone.db));
  });

  test('offline then reconnect: a lost connection mid-pull resumes where it stopped', async () => {
    const { ipad, cloud, phone } = await pair();
    cloud.pageSize = 3;
    ipad.link.failFetchAfter = 1;
    await expect(pullChanges(ipad.db, ipad.transport, T)).rejects.toThrow(/connection lost/);
    expect(readLibrary(ipad.db).books.length).toBe(3);
    ipad.link.failFetchAfter = Infinity;
    await pullChanges(ipad.db, ipad.transport, T + 1000);
    expect(readLibrary(ipad.db)).toEqual(readLibrary(phone.db));
  });

  test('partial failure: a session whose book is missing waits in the inbox, then applies', async () => {
    const { ipad, phone } = await pair();
    W.addBook(phone.db, { id: 'new', title: 'A New Book', total_pages: 200 });
    W.logSession(phone.db, { id: 'snew', book_id: 'new', at: '2026-12-09T02:00:00Z', start_page: 0, end_page: 12, seconds: 700 });
    const session = readRecord(phone.db, 'session', 'snew', T + 10, 'phone');
    const book = readRecord(phone.db, 'book', 'new', T + 10, 'phone');
    expect(receiveAll(ipad.db, [session], T)).toBe(0);
    expect(inbox(ipad)).toEqual([{ kind: 'session', id: 'snew', error: expect.stringMatching(/has not arrived/) }]);
    expect(receiveAll(ipad.db, [book], T)).toBe(2);
    expect(inbox(ipad)).toEqual([]);
    expect(readLibrary(ipad.db).sessions.map((s) => s.id)).toContain('snew');
  });

  test('a book and its session in the same batch apply in the right order', async () => {
    const { ipad, phone } = await pair();
    W.addBook(phone.db, { id: 'new', title: 'A New Book', total_pages: 200 });
    W.logSession(phone.db, { id: 'snew', book_id: 'new', at: '2026-12-09T02:00:00Z', start_page: 0, end_page: 12, seconds: 700 });
    const records = [readRecord(phone.db, 'session', 'snew', T, 'phone'), readRecord(phone.db, 'book', 'new', T, 'phone')];
    expect(receiveAll(ipad.db, records, T)).toBe(2);
    expect(inbox(ipad)).toEqual([]);
  });

  test('a broken record never blocks the rest, and the pull still finishes', async () => {
    const { ipad, cloud } = await pair();
    cloud.records.set('book:junk', { kind: 'book', id: 'junk', version: T, device: 'phone', deleted: false, fields: { title: '' }, tag: 'tj', seq: ++cloud.seq });
    expect(await pullChanges(ipad.db, ipad.transport, T)).toBe(8);
    expect(inbox(ipad).map((r) => r.id)).toEqual(['junk']);
    expect(readLibrary(ipad.db).books).toHaveLength(3);
  });

  test('duplicate delivery: the same record twice applies once', async () => {
    const { ipad } = await pair();
    await pullChanges(ipad.db, ipad.transport, T);
    const before = readLibrary(ipad.db);
    // Forget the token, as if the device crashed before saving it.
    ipad.db.runSync("DELETE FROM sync_state WHERE key = 'token'", []);
    await pullChanges(ipad.db, ipad.transport, T + 1000);
    expect(readLibrary(ipad.db)).toEqual(before);
    expect(ipad.db.getAllSync('SELECT * FROM sync_outbox', [])).toEqual([]);
  });

  test('a session already deleted here is not brought back by a later edit arriving out of order', async () => {
    const { ipad, phone } = await pair();
    await pullChanges(ipad.db, ipad.transport, T);
    const s = readLibrary(ipad.db).sessions[0];
    const alive = readRecord(phone.db, 'session', s.id, T + 50, 'mac');
    receiveAll(ipad.db, [{ kind: 'session', id: s.id, version: T + 10, device: 'phone', deleted: true }], T);
    ipad.db.runSync('DELETE FROM sync_outbox', []);
    receiveAll(ipad.db, [alive], T + 60);
    expect(readLibrary(ipad.db).sessions.map((x) => x.id)).not.toContain(s.id);
    // and the deletion goes back up, later than the stray edit, so every device agrees
    expect(ipad.db.getAllSync<{ deleted: number; changed_at: number }>('SELECT deleted, changed_at FROM sync_outbox WHERE id = ?', [s.id])).toEqual([{ deleted: 1, changed_at: expect.any(Number) }]);
    expect(ipad.db.getAllSync<{ changed_at: number }>('SELECT changed_at FROM sync_outbox', [])[0].changed_at).toBeGreaterThan(T + 50);
  });

  test("an older copy of a record never replaces a newer one", async () => {
    const { ipad, phone } = await pair();
    await pullChanges(ipad.db, ipad.transport, T);
    const stale = readRecord(phone.db, 'book', 'b2', 1, 'phone');
    receiveAll(ipad.db, [{ ...stale, fields: { ...stale.fields, title: 'Stale Title' } }], T);
    expect(readLibrary(ipad.db).books.find((b) => b.id === 'b2')!.title).toBe('Small Fry');
  });
});
