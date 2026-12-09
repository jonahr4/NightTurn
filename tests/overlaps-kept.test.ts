// "Keep both" on two overlapping sessions is remembered in settings (and so syncs), and the
// list never grows with pairs whose sessions are gone.
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import { openOverlaps } from '../lib/sync/overlaps';
import { memoryDb, seed } from './sqlite';

type Db = ReturnType<typeof memoryDb>;
const at = (h: number) => `2026-12-08T0${h}:00:00.000Z`;
const twice = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  // Two devices logged pages 286 to 306 of Red Rising without hearing from each other.
  W.logSession(db, { id: 'p1', book_id: 'b1', at: at(3), start_page: 286, end_page: 306, seconds: 1200 });
  W.logSession(db, { id: 'p2', book_id: 'b1', at: at(4), start_page: 290, end_page: 306, seconds: 900 });
  return db;
};
const open = (db: Db) => openOverlaps(readLibrary(db).sessions, readSettings(db).overlaps_ok);

describe('keepOverlap', () => {
  test('happy path: a kept pair stops being flagged and stays kept after reading again', () => {
    const db = twice();
    expect(open(db)).toHaveLength(1);
    W.keepOverlap(db, 'p1', 'p2');
    expect(open(db)).toEqual([]);
    expect(readSettings(db).overlaps_ok).toEqual(['p1|p2']);
  });

  test('keeping the same pair twice, in either order, stores it once', () => {
    const db = twice();
    W.keepOverlap(db, 'p1', 'p2');
    W.keepOverlap(db, 'p2', 'p1');
    expect(readSettings(db).overlaps_ok).toEqual(['p1|p2']);
  });

  test('pairs whose sessions were deleted are dropped the next time one is kept', () => {
    const db = twice();
    W.keepOverlap(db, 'p1', 'p2');
    W.deleteSession(db, 'p2');
    W.logSession(db, { id: 'p3', book_id: 'b1', at: at(5), start_page: 286, end_page: 300, seconds: 800 });
    W.keepOverlap(db, 'p1', 'p3');
    expect(readSettings(db).overlaps_ok).toEqual(['p1|p3']);
  });

  test('refuses a session that does not exist, or a session paired with itself', () => {
    const db = twice();
    expect(() => W.keepOverlap(db, 'p1', 'nope')).toThrow();
    expect(() => W.keepOverlap(db, 'p1', 'p1')).toThrow();
    expect(readSettings(db).overlaps_ok).toBeUndefined();
  });

  test('a malformed stored value (from an old or broken sync) reads as nothing kept', () => {
    const db = twice();
    db.runSync("INSERT INTO settings (key, value) VALUES ('overlaps_ok', '{\"x\":1}')", []);
    expect(readSettings(db).overlaps_ok).toBeUndefined();
    expect(open(db)).toHaveLength(1);
  });
});
