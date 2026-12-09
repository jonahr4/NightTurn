// Change capture: every write path queues the right record, without write.ts knowing.
import { describe, expect, test } from '@jest/globals';
import { run } from '../../lib/db/driver';
import { importLibrary } from '../../lib/db/import';
import { discardLive, finishLive, saveLive } from '../../lib/db/live';
import { migrate, MIGRATIONS } from '../../lib/db/migrations';
import * as W from '../../lib/db/write';
import { applyRecord } from '../../lib/sync/records';
import * as T from '../../lib/timer';
import { memoryDb, rawDb, seed } from '../sqlite';

type Db = ReturnType<typeof memoryDb>;
const queued = (db: Db) => db.getAllSync<{ kind: string; id: string; deleted: number }>('SELECT kind, id, deleted FROM sync_outbox ORDER BY kind, id', []);
const clear = (db: Db) => run(db, 'DELETE FROM sync_outbox');
const withSeed = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  clear(db);
  return db;
};

describe('change tracking', () => {
  test('importing the seed queues every book, session and setting', () => {
    const db = memoryDb();
    importLibrary(db, seed());
    const q = queued(db);
    expect(q.filter((r) => r.kind === 'book').map((r) => r.id)).toEqual(['b1', 'b2', 'b3']);
    expect(q.filter((r) => r.kind === 'session')).toHaveLength(4);
    expect(q.some((r) => r.kind === 'setting' && r.id === 'lap_pages')).toBe(true);
  });

  test('logging a session queues the session and its book', () => {
    const db = withSeed();
    W.logSession(db, { id: 's9', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 290, end_page: 316, seconds: 1600, splits: [{ pages: 10, seconds: 600 }, { pages: 16, seconds: 1000 }] });
    expect(queued(db)).toEqual([
      { kind: 'book', id: 'b1', deleted: 0 },
      { kind: 'session', id: 's9', deleted: 0 },
    ]);
  });

  test('deleting a session queues its deletion, even though its laps go too', () => {
    const db = withSeed();
    W.logSession(db, { id: 's9', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 306, seconds: 1200, splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    clear(db);
    W.deleteSession(db, 's9');
    expect(queued(db)).toContainEqual({ kind: 'session', id: 's9', deleted: 1 });
  });

  test('editing a session that drops its laps queues the session once', () => {
    const db = withSeed();
    W.logSession(db, { id: 's9', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 306, seconds: 1200, splits: [{ pages: 10, seconds: 600 }, { pages: 10, seconds: 600 }] });
    clear(db);
    W.editSession(db, 's9', { start_page: 286, end_page: 306, seconds: 1300 });
    expect(queued(db).filter((r) => r.kind === 'session')).toEqual([{ kind: 'session', id: 's9', deleted: 0 }]);
  });

  test('notes, hidden picks and settings are tracked', () => {
    const db = withSeed();
    W.addNote(db, { id: 'n1', book_id: 'b1', kind: 'quote', text: 'Break the chains.', page: 12, at: '2026-12-06T02:00:00Z' });
    W.hideRec(db, 'OL5W');
    W.setGoals(db, 30, 20);
    expect(queued(db)).toEqual([
      { kind: 'hidden', id: 'OL5W', deleted: 0 },
      { kind: 'note', id: 'n1', deleted: 0 },
      { kind: 'setting', id: 'goals', deleted: 0 },
    ]);
    clear(db);
    W.unhideAll(db);
    W.deleteNote(db, 'n1');
    expect(queued(db)).toEqual([
      { kind: 'hidden', id: 'OL5W', deleted: 1 },
      { kind: 'note', id: 'n1', deleted: 1 },
    ]);
  });

  test('the first-launch flag, the running timer and the catalogue cache stay on the device', () => {
    const db = withSeed();
    run(db, "INSERT INTO settings (key, value) VALUES ('seeded', 'true')");
    saveLive(db, T.startLive({ sessionId: 'live', bookId: 'b1', startPage: 286, lapPages: 10, par: null }, 0));
    run(db, "INSERT INTO catalog_cache (url, body, at) VALUES ('u', '{}', 0)");
    discardLive(db);
    expect(queued(db)).toEqual([]);
  });

  test('finishing the timer queues the logged session', () => {
    const db = withSeed();
    const start = Date.parse('2026-12-07T03:00:00Z');
    saveLive(db, { ...T.startLive({ sessionId: 'live', bookId: 'b1', startPage: 286, lapPages: 10, par: null }, start), splits: [{ pages: 10, ms: 600_000 }] });
    finishLive(db, 296, null, start + 600_000);
    expect(queued(db).map((r) => `${r.kind}:${r.id}`)).toEqual(['book:b1', 'session:live']);
  });

  test('a change applied from iCloud is not queued to go back', () => {
    const db = withSeed();
    applyRecord(db, { kind: 'book', id: 'x', version: 1, device: 'ipad', deleted: false, fields: { title: 'From the iPad', author: '', total_pages: 0, current_page: 0, shelf: 'want', rating: 0, cover: '', target_date: '', added: '2026-12-08', finished: '', series_name: null, series_position: null, meta: null } });
    expect(queued(db)).toEqual([]);
  });

  test('a library from before sync is queued whole on upgrade', () => {
    const v1 = rawDb();
    migrate(v1, MIGRATIONS.slice(0, 1));
    importLibrary(v1, seed());
    run(v1, "INSERT INTO settings (key, value) VALUES ('seeded', 'true')");
    migrate(v1);
    const q = v1.getAllSync<{ kind: string; id: string; changed_at: number }>('SELECT kind, id, changed_at FROM sync_outbox', []);
    expect(q.filter((r) => r.kind === 'book')).toHaveLength(3);
    expect(q.filter((r) => r.kind === 'session')).toHaveLength(4);
    expect(q.some((r) => r.id === 'seeded')).toBe(false);
    // Backfilled rows carry version 0, so any real edit elsewhere wins over them.
    expect(new Set(q.map((r) => r.changed_at))).toEqual(new Set([0]));
  });
});
