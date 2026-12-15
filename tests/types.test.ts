// The constants in types.ts against the schema and validators that depend on them.
import { describe, expect, test } from '@jest/globals';
import { one } from '../lib/db/driver';
import { readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import { KINDS } from '../lib/sync/types';
import { DEFAULT_SETTINGS, LAP_SIZES, SHELF_NAMES, SHELVES } from '../lib/types';
import { memoryDb } from './sqlite';

describe('shelves', () => {
  test('every shelf has a name, and only those three', () => {
    expect(SHELVES).toEqual(['current', 'want', 'read']);
    expect(Object.keys(SHELF_NAMES).sort()).toEqual([...SHELVES].sort());
  });

  test('the database accepts exactly these shelves', () => {
    const db = memoryDb();
    for (const shelf of SHELVES) W.addBook(db, { id: shelf, title: shelf, shelf });
    expect(() => db.runSync("INSERT INTO books (id, title, shelf) VALUES ('x', 'x', 'attic')", [])).toThrow();
  });

  test('an unknown shelf from outside falls back to Want to Read', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'x', title: 'X', shelf: 'attic' as never });
    expect(one<{ shelf: string }>(db, "SELECT shelf FROM books WHERE id = 'x'")!.shelf).toBe('want');
  });
});

describe('lap sizes', () => {
  test('ten pages is the default and on offer', () => {
    expect(LAP_SIZES).toContain(DEFAULT_SETTINGS.lap_pages);
    expect(DEFAULT_SETTINGS.lap_pages).toBe(10);
  });

  test('any whole number from 1 to 100 can be the default', () => {
    const db = memoryDb();
    for (const n of [...LAP_SIZES, 7, 1, 100]) expect(() => W.setLapPages(db, n)).not.toThrow();
    expect(readSettings(db).lap_pages).toBe(100);
    for (const bad of [0, -5, 101, 2.5, NaN]) expect(() => W.setLapPages(db, bad)).toThrow(/whole number from 1 to 100/);
    expect(readSettings(db).lap_pages).toBe(100);
  });
});

describe('default settings', () => {
  test('a new library reads as the defaults', () => {
    expect(readSettings(memoryDb())).toEqual(DEFAULT_SETTINGS);
  });

  test('no goals and no benchmark by default', () => {
    expect(DEFAULT_SETTINGS.goals).toEqual({ books_year: 0, pages_day: 0 });
    expect(DEFAULT_SETTINGS.benchmark).toBeUndefined();
    expect(DEFAULT_SETTINGS.theme).toBe('night');
  });

  test('reading the defaults twice gives independent copies', () => {
    const db = memoryDb();
    const a = readSettings(db);
    a.goals.books_year = 99;
    expect(readSettings(db).goals.books_year).toBe(0);
  });
});

describe('sync record kinds', () => {
  test('one kind per synced table, nothing device-local', () => {
    expect(KINDS).toEqual(['book', 'session', 'note', 'setting', 'hidden']);
  });
});
