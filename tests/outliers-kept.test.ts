// "It's right" on a flagged session is remembered (and syncs, as a setting).
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import { outliers } from '../lib/outliers';
import { memoryDb, seed } from './sqlite';

const withOdd = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  // 300 pages in 20 minutes: a typo, or a very good night.
  W.logSession(db, { id: 'odd', book_id: 'b1', at: '2026-12-08T03:00:00Z', start_page: 0, end_page: 300, seconds: 1200 });
  return db;
};
const flagged = (db: ReturnType<typeof memoryDb>) => outliers(readLibrary(db).sessions, readSettings(db).outliers_ok).map((f) => f.session.id);

describe('keepSession', () => {
  test('happy path: a session marked right is not flagged again', () => {
    const db = withOdd();
    expect(flagged(db)).toContain('odd');
    W.keepSession(db, 'odd');
    expect(flagged(db)).not.toContain('odd');
  });
  test('marking it twice stores it once', () => {
    const db = withOdd();
    W.keepSession(db, 'odd');
    W.keepSession(db, 'odd');
    expect(readSettings(db).outliers_ok).toEqual(['odd']);
  });
  test('ids of deleted sessions are dropped when the next is kept', () => {
    const db = withOdd();
    W.keepSession(db, 'odd');
    W.logSession(db, { id: 'odd2', book_id: 'b2', at: '2026-12-08T04:00:00Z', start_page: 0, end_page: 300, seconds: 1100 });
    W.deleteSession(db, 'odd');
    W.keepSession(db, 'odd2');
    expect(readSettings(db).outliers_ok).toEqual(['odd2']);
  });
  test('refuses a session that does not exist', () => {
    const db = withOdd();
    expect(() => W.keepSession(db, 'nope')).toThrow();
  });
  test('a malformed stored value reads as nothing kept', () => {
    const db = withOdd();
    db.runSync("INSERT INTO settings (key, value) VALUES ('outliers_ok', '42')", []);
    expect(readSettings(db).outliers_ok).toBeUndefined();
  });
});
