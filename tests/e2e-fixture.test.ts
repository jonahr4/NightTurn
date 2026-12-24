// The backups the Maestro import flows use (.maestro/fixtures). If the import format moves on, or
// the shelf logic changes what the flows expect to see, this fails here in a second instead of on
// the emulator.
import { describe, expect, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import { badgeBoard, badgeTile } from '../lib/badges';
import { arrangeShelf, defaultView, pickSort, type ShelfView } from '../lib/shelf';
import { currentBooks } from '../lib/stats';
import { lapChoices } from '../lib/types';
import { memoryDb, seed } from './sqlite';

const fixture = (name: string) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', '.maestro', 'fixtures', name), 'utf8'));
const backup = () => fixture('maestro-backup.json');
const shelf = () => fixture('maestro-shelf.json');

describe('Maestro backup fixture (import-backup.yaml)', () => {
  test('imports one book, one session and one note into the seed library: "Added 1 book, 1 session and 1 note."', () => {
    const db = memoryDb();
    importLibrary(db, seed());
    expect(importLibrary(db, backup())).toEqual({ books: 1, sessions: 1, notes: 1, skipped: 0 });
    const lib = readLibrary(db);
    expect(lib.books.find((b) => b.id === 'maestro-b1')).toMatchObject({ shelf: 'current', current_page: 20 });
    expect(lib.notes.find((n) => n.id === 'maestro-n1')).toMatchObject({ kind: 'quote', text: 'Imported quote from the Maestro backup' });
    // The flow then expects 2 books on Reading and 5 sessions in History.
    expect(lib.books.filter((b) => b.shelf === 'current')).toHaveLength(2);
    expect(lib.sessions).toHaveLength(5);
  });

  test('importing it a second time adds nothing: "Nothing new in that file."', () => {
    const db = memoryDb();
    importLibrary(db, backup());
    expect(importLibrary(db, backup())).toEqual({ books: 0, sessions: 0, notes: 0, skipped: 0 });
  });

  test('imports into an empty library too (a fresh install without the seed)', () => {
    expect(importLibrary(memoryDb(), backup()).books).toBe(1);
  });

  test('uses ids that cannot collide with the seed library', () => {
    const ids = new Set(seed().books.map((b: { id: string }) => b.id));
    for (const b of [...backup().books, ...shelf().books]) expect(ids.has(b.id)).toBe(false);
  });
});

describe('the fixtures are in the format the app exports today', () => {
  for (const name of ['maestro-backup.json', 'maestro-shelf.json']) {
    test(`${name}: same version and fields as a fresh export`, () => {
      const data = fixture(name);
      const db = memoryDb();
      importLibrary(db, data);
      const out = exportLibrary(readLibrary(db));
      expect(data.version).toBe(out.version);
      expect(Object.keys(data).sort()).toEqual(Object.keys(out).sort());
      // Every field a book is exported with is in the fixture (meta and series are optional there).
      const fields = new Set(Object.keys(out.books[0]).filter((k) => k !== 'meta' && k !== 'series'));
      for (const b of data.books) for (const f of fields) expect([b.id, f, f in b]).toEqual([b.id, f, true]);
    });

    test(`${name}: its books are marked as already looked up, so the app makes no network calls for them`, () => {
      const db = memoryDb();
      importLibrary(db, fixture(name));
      for (const b of readLibrary(db).books) expect(b.meta?.checked).toBe('2099-01-01');
    });
  }
});

describe('Maestro shelf fixture (shelf-sort-filter.yaml)', () => {
  const books = () => {
    const db = memoryDb();
    importLibrary(db, seed());
    expect(importLibrary(db, shelf())).toEqual({ books: 8, sessions: 0, notes: 0, skipped: 0 });
    return readLibrary(db).books.filter((b) => b.shelf === 'read');
  };
  const titles = (v: ShelfView) => arrangeShelf(books(), v).map((b) => b.title);
  const base = defaultView('read');

  test('fills Read with eight books, more than the six it takes for the shelf search to show', () => {
    expect(books()).toHaveLength(8);
  });

  test('"pear" finds two books, as the Books search does (title, author, series)', () => {
    const hits = books().filter((b) => `${b.title} ${b.author} ${b.series?.name ?? ''}`.toLowerCase().includes('pear'));
    expect(hits.map((b) => b.title).sort()).toEqual(['Driftwood Pear', 'Hawthorn Pear Tree']);
  });

  test('Title sorts A to Z, and picking it again sorts Z to A', () => {
    const az = pickSort(base, 'title');
    expect(az.order).toBe('asc');
    expect(titles(az).slice(0, 2)).toEqual(['Alder Road', 'Birch Hollow']);
    const za = pickSort(az, 'title');
    expect(za.order).toBe('desc');
    expect(titles(za).slice(0, 2)).toEqual(['Hawthorn Pear Tree', 'Ginkgo Year']);
  });

  test('5 stars leaves 2, under 300 pages still 2, the year 2025 leaves 1 (Alder Road)', () => {
    const five: ShelfView = { ...base, stars: '5' };
    expect(titles(five)).toHaveLength(2);
    const short: ShelfView = { ...five, length: 'short' };
    expect(titles(short)).toHaveLength(2);
    expect(titles({ ...short, year: '2025' })).toEqual(['Alder Road']);
  });
});

describe('what the flows expect of the seed library', () => {
  const lib = () => {
    const db = memoryDb();
    importLibrary(db, seed());
    return readLibrary(db);
  };
  const today = '2026-12-24';

  test('Tonight and Start open on Red Rising at page 286 of 380, laps of 10 (timer-lap, settings)', () => {
    const l = lib();
    expect(currentBooks(l)[0]).toMatchObject({ title: 'Red Rising', current_page: 286, total_pages: 380 });
    expect(l.settings.lap_pages).toBe(10);
    expect(lapChoices(15)).toContain(15);
  });

  test('the first timed session is earned on Red Rising, and First book finished is not yet (badges)', () => {
    const l = lib();
    const first = badgeTile(l, 'first', today)!;
    expect(first.name).toBe('First session on the clock');
    expect(first.earned).toBeTruthy();
    expect(l.books.find((b) => b.id === first.earned!.book_id)?.title).toBe('Red Rising');
    const books = badgeTile(l, 'books-1', today)!;
    expect(books).toMatchObject({ name: 'First book finished', needs: 'Finish a book. One imported from Goodreads counts.' });
    expect(books.earned).toBeFalsy();
    const board = badgeBoard(l, today);
    expect(board.earned).toBeGreaterThan(0);
    expect(board.earned).toBeLessThan(board.total);
  });
});
