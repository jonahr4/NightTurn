import { describe, expect, test } from '@jest/globals';
import { one } from '../../lib/db/driver';
import { importLibrary } from '../../lib/db/import';
import { readLibrary } from '../../lib/db/read';
import * as W from '../../lib/db/write';
import { getState } from '../../lib/sync/clock';
import { applyRecord, readFields, readRecord } from '../../lib/sync/records';
import type { SyncRecord } from '../../lib/sync/types';
import { memoryDb, seed } from '../sqlite';

type Db = ReturnType<typeof memoryDb>;
const loaded = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return db;
};
/** Move a record from one database to another, the way sync does. */
const carry = (from: Db, to: Db, kind: SyncRecord['kind'], id: string) => applyRecord(to, readRecord(from, kind, id, 1, 'phone'));
const history = { started: '2020-02-01', finished: '2020-02-20', score: 9 };

describe('readRecord', () => {
  test('a book carries every column, its meta as stored', () => {
    const r = readRecord(loaded(), 'book', 'b1', 5, 'phone');
    expect(r).toMatchObject({ kind: 'book', id: 'b1', version: 5, device: 'phone', deleted: false });
    expect(r.fields).toMatchObject({ title: 'Red Rising', current_page: 286, total_pages: 380, shelf: 'current' });
    expect(typeof r.fields!.meta).toBe('string');
  });

  test('a session carries its laps inside it', () => {
    const db = loaded();
    W.logSession(db, { id: 's9', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 306, seconds: 1200, splits: [{ pages: 10, seconds: 590 }, { pages: 10, seconds: 610 }] });
    expect(readRecord(db, 'session', 's9', 1, 'phone').fields).toMatchObject({ book_id: 'b1', pages: 20, seconds: 1200, splits: [{ pages: 10, seconds: 590 }, { pages: 10, seconds: 610 }] });
  });

  test('a row that no longer exists reads as a deletion', () => {
    expect(readRecord(loaded(), 'note', 'gone', 3, 'phone')).toEqual({ kind: 'note', id: 'gone', version: 3, device: 'phone', deleted: true });
  });

  test('a session logged by hand has no time and no laps', () => {
    const db = loaded();
    W.logSession(db, { id: 'h', book_id: 'b1', at: '2026-12-07T03:00:00Z', start_page: 286, end_page: 290, seconds: null });
    expect(readFields(db, 'session', 'h')).toMatchObject({ seconds: null, splits: [] });
  });

  test('settings and hidden picks', () => {
    const db = loaded();
    W.hideRec(db, 'OL7W');
    expect(readFields(db, 'setting', 'lap_pages')).toEqual({ value: '10' });
    expect(readFields(db, 'hidden', 'OL7W')).toEqual({});
    expect(readFields(db, 'hidden', 'OL8W')).toBeNull();
  });
});

describe('applyRecord', () => {
  test('a whole library moves across record by record and comes out the same', () => {
    const phone = loaded();
    const ipad = memoryDb();
    for (const b of readLibrary(phone).books) carry(phone, ipad, 'book', b.id);
    for (const s of readLibrary(phone).sessions) carry(phone, ipad, 'session', s.id);
    carry(phone, ipad, 'setting', 'lap_pages');
    expect(readLibrary(ipad)).toEqual(readLibrary(phone));
  });

  test('meta.history arrives exactly', () => {
    const phone = loaded();
    W.addBook(phone, { id: 'old', title: 'An Old Read', shelf: 'read', finished: '2020-02-20', meta: { history } });
    const ipad = memoryDb();
    carry(phone, ipad, 'book', 'old');
    expect(readLibrary(ipad).books[0].meta).toEqual({ history });
  });

  test("updating a book in place keeps its notes (it is never deleted and re-added)", () => {
    const db = loaded();
    W.addNote(db, { id: 'n1', book_id: 'b1', kind: 'note', text: 'Darrow.', page: 10, at: '2026-12-06T02:00:00Z' });
    const r = readRecord(db, 'book', 'b1', 2, 'ipad');
    applyRecord(db, { ...r, fields: { ...r.fields, rating: 5 } });
    expect(readLibrary(db).notes).toHaveLength(1);
    expect(readLibrary(db).books.find((b) => b.id === 'b1')!.rating).toBe(5);
  });

  test('a session whose book has not arrived is refused, changing nothing', () => {
    const phone = loaded();
    const ipad = memoryDb();
    const s = readLibrary(phone).sessions[0];
    expect(() => carry(phone, ipad, 'session', s.id)).toThrow(/has not arrived/);
    expect(one(ipad, 'SELECT 1 AS x FROM sessions')).toBeUndefined();
    expect(getState(ipad, 'applying')).toBeUndefined();
  });

  test('a book with sessions is kept when another device deleted it', () => {
    const db = loaded();
    expect(applyRecord(db, { kind: 'book', id: 'b1', version: 9, device: 'ipad', deleted: true })).toBe('kept');
    expect(readLibrary(db).books.map((b) => b.id)).toContain('b1');
  });

  test('a book without sessions is deleted, and its notes with it', () => {
    const db = loaded();
    W.addNote(db, { id: 'n1', book_id: 'b2', kind: 'note', text: 'Next.', page: null, at: '2026-12-06T02:00:00Z' });
    expect(applyRecord(db, { kind: 'book', id: 'b2', version: 9, device: 'ipad', deleted: true })).toBe('applied');
    expect(readLibrary(db).books.map((b) => b.id)).toEqual(['b1', 'b3']);
    expect(readLibrary(db).notes).toEqual([]);
  });

  test('a deleted session leaves its notes, unlinked', () => {
    const db = loaded();
    const s = readLibrary(db).sessions[0];
    W.addNote(db, { id: 'n1', book_id: 'b1', session_id: s.id, kind: 'note', text: 'Mid-session.', page: 209, at: s.at });
    applyRecord(db, { kind: 'session', id: s.id, version: 9, device: 'ipad', deleted: true });
    expect(readLibrary(db).sessions).toHaveLength(3);
    expect(readLibrary(db).notes[0].session_id).toBeUndefined();
  });

  test('laps that disagree with their session are dropped, the session kept', () => {
    const db = loaded();
    const r = readRecord(db, 'session', readLibrary(db).sessions[3].id, 2, 'ipad');
    applyRecord(db, { ...r, fields: { ...r.fields, splits: [{ pages: 3, seconds: 10 }] } });
    expect(readLibrary(db).sessions[3].splits).toBeUndefined();
  });

  test('a book with no title, a bad row, or the per-device flag is refused', () => {
    const db = loaded();
    expect(() => applyRecord(db, { kind: 'book', id: 'x', version: 1, device: 'ipad', deleted: false, fields: { title: '' } })).toThrow(/title/);
    expect(() => applyRecord(db, { kind: 'book', id: 'x', version: 1, device: 'ipad', deleted: false, fields: { title: 'X', shelf: 'attic' } })).toThrow();
    expect(() => applyRecord(db, { kind: 'setting', id: 'seeded', version: 1, device: 'ipad', deleted: false, fields: { value: 'true' } })).toThrow(/one device/);
    expect(readLibrary(db).books).toHaveLength(3);
  });

  test('unreadable meta is dropped rather than stored', () => {
    const db = loaded();
    const r = readRecord(db, 'book', 'b2', 2, 'ipad');
    applyRecord(db, { ...r, fields: { ...r.fields, meta: '{not json' } });
    expect(readLibrary(db).books.find((b) => b.id === 'b2')!.meta).toBeUndefined();
  });
});
