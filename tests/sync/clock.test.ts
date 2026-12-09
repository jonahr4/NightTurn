import { describe, expect, test } from '@jest/globals';
import { one } from '../../lib/db/driver';
import * as W from '../../lib/db/write';
import { getState, nextVersion, observe, stampChanges } from '../../lib/sync/clock';
import { memoryDb } from '../sqlite';

const T = Date.parse('2026-12-09T03:00:00Z');
const stamps = (db: ReturnType<typeof memoryDb>) => db.getAllSync<{ id: string; changed_at: number | null }>('SELECT id, changed_at FROM sync_outbox ORDER BY id', []);

describe('nextVersion', () => {
  test('follows the wall clock', () => {
    const db = memoryDb();
    expect(nextVersion(db, T)).toBe(T);
    expect(nextVersion(db, T + 5000)).toBe(T + 5000);
  });

  test('never repeats or goes backwards, even if the wall clock does', () => {
    const db = memoryDb();
    expect(nextVersion(db, T)).toBe(T);
    expect(nextVersion(db, T)).toBe(T + 1);
    expect(nextVersion(db, T - 60_000)).toBe(T + 2);
  });

  test('survives being reopened: the clock lives in the database', () => {
    const db = memoryDb();
    nextVersion(db, T);
    expect(getState(db, 'clock')).toBe(String(T));
  });

  test('drops fractions of a millisecond', () => {
    expect(nextVersion(memoryDb(), T + 0.7)).toBe(T);
  });
});

describe('observe', () => {
  test('a version seen from elsewhere pushes the next local one past it', () => {
    const db = memoryDb();
    observe(db, T + 3_600_000);
    expect(nextVersion(db, T)).toBe(T + 3_600_001);
  });

  test('an older version changes nothing', () => {
    const db = memoryDb();
    nextVersion(db, T);
    observe(db, T - 1000);
    expect(nextVersion(db, T)).toBe(T + 1);
  });

  test('ignores versions that are not numbers', () => {
    const db = memoryDb();
    observe(db, Number.NaN);
    observe(db, Infinity);
    expect(nextVersion(db, T)).toBe(T);
  });
});

describe('stampChanges', () => {
  test('gives every unstamped change one version', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'a', title: 'A' });
    W.addBook(db, { id: 'b', title: 'B' });
    stampChanges(db, T);
    expect(stamps(db)).toEqual([
      { id: 'a', changed_at: T },
      { id: 'b', changed_at: T },
    ]);
  });

  test('leaves already-stamped changes alone', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'a', title: 'A' });
    stampChanges(db, T);
    W.addBook(db, { id: 'b', title: 'B' });
    stampChanges(db, T + 1000);
    expect(stamps(db)).toEqual([
      { id: 'a', changed_at: T },
      { id: 'b', changed_at: T + 1000 },
    ]);
  });

  test('a change made again after stamping is stamped again, later', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'a', title: 'A' });
    stampChanges(db, T);
    W.updateBook(db, 'a', { title: 'A, again' });
    stampChanges(db, T);
    expect(stamps(db)).toEqual([{ id: 'a', changed_at: T + 1 }]);
  });

  test('with nothing to stamp, the clock does not move', () => {
    const db = memoryDb();
    stampChanges(db, T);
    expect(one(db, "SELECT 1 FROM sync_state WHERE key = 'clock'")).toBeUndefined();
  });
});
