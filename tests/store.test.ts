// The store's write path: every change is stamped for sync the moment it is made.
import { beforeAll, describe, expect, jest, test } from '@jest/globals';
import * as W from '../lib/db/write';

jest.mock('../lib/db/open', () => ({
  openLibraryDb: async () => {
    const { memoryDb, seed } = require('./sqlite');
    const db = memoryDb();
    require('../lib/db/import').importLibrary(db, seed());
    return db;
  },
}));

let store: typeof import('../lib/store');
beforeAll(async () => {
  store = require('../lib/store');
  await store.boot();
});

const outbox = () => store.database().getAllSync<{ kind: string; id: string; changed_at: number | null }>('SELECT * FROM sync_outbox', []);

describe('act', () => {
  test('a change is stamped with the time it was made', () => {
    store.database().runSync('DELETE FROM sync_outbox', []);
    const before = Date.now();
    store.act((db) => W.updateBook(db, 'b1', { title: 'Red Rising.' }));
    const row = outbox().find((r) => r.kind === 'book' && r.id === 'b1')!;
    expect(row.changed_at).not.toBeNull();
    expect(row.changed_at!).toBeGreaterThanOrEqual(before);
    expect(store.useStore.getState().lib.books.find((b) => b.id === 'b1')!.title).toBe('Red Rising.');
  });

  test('every change tells sync, and a refused change does not', () => {
    const written = jest.fn();
    store.whenWritten(written);
    store.act((db) => W.setLapPages(db, 20));
    expect(written).toHaveBeenCalledTimes(1);
    expect(() => store.act((db) => W.updateBook(db, 'nope', { title: 'x' }))).toThrow();
    expect(written).toHaveBeenCalledTimes(1);
    store.whenWritten(() => {});
  });

  test('nothing is left unstamped after a change', () => {
    store.act((db) => W.hideRec(db, 'OL1W'));
    expect(outbox().filter((r) => r.changed_at === null)).toHaveLength(0);
  });
});
