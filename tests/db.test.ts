import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from '@jest/globals';
import { bookKey, goodreadsBooks, libraryCSV, notesMarkdown, sessionsCSV } from '../lib/csv';
import { one } from '../lib/db/driver';
import { exportLibrary, importGoodreads, importLibrary } from '../lib/db/import';
import { discardLive, finishLive, readLive, saveLive } from '../lib/db/live';
import { migrate, MIGRATIONS } from '../lib/db/migrations';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import * as T from '../lib/timer';
import { totals } from '../lib/stats';
import { memoryDb, seed } from './sqlite';

const loaded = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return db;
};
const book = (db: ReturnType<typeof memoryDb>, id = 'b1') => readLibrary(db).books.find((b) => b.id === id)!;
const session = (over: Partial<W.NewSession> = {}): W.NewSession => ({
  id: 'x1',
  book_id: 'b1',
  at: '2026-12-06T02:00:00Z',
  start_page: 286,
  end_page: 306,
  seconds: 1200,
  splits: [{ pages: 10, seconds: 590 }, { pages: 10, seconds: 610 }],
  ...over,
});

describe('schema', () => {
  test('migrations are versioned and safe to run again', () => {
    const db = memoryDb();
    expect(one<any>(db, 'PRAGMA user_version').user_version).toBe(MIGRATIONS.length);
    expect(() => migrate(db)).not.toThrow();
    migrate(db, [...MIGRATIONS, 'ALTER TABLE books ADD COLUMN later TEXT']);
    expect(one<any>(db, 'PRAGMA user_version').user_version).toBe(MIGRATIONS.length + 1);
    expect(() => migrate(db)).toThrow(/newer version/);
  });

  test('a failed migration leaves the version where it was', () => {
    const db = memoryDb();
    expect(() => migrate(db, [...MIGRATIONS, 'CREATE TABLE ok (a); NOT SQL'])).toThrow();
    expect(one<any>(db, 'PRAGMA user_version').user_version).toBe(MIGRATIONS.length);
    expect(one(db, "SELECT 1 FROM sqlite_master WHERE name = 'ok'")).toBeUndefined();
  });
});

describe('sessions', () => {
  test('logging advances the bookmark and keeps the splits', () => {
    const db = loaded();
    W.logSession(db, session());
    expect(book(db).current_page).toBe(306);
    expect(readLibrary(db).sessions.at(-1)).toMatchObject({ date: '2026-12-05', pages: 20, pace: 60, splits: [{ pages: 10, seconds: 590 }, { pages: 10, seconds: 610 }] });
    W.logSession(db, session()); // the same session twice is one session
    expect(readLibrary(db).sessions).toHaveLength(5);
  });

  test('reaching the end finishes the book, deleting rolls it back', () => {
    const db = loaded();
    W.logSession(db, session({ end_page: 380, splits: null }));
    expect(book(db)).toMatchObject({ shelf: 'read', finished: '2026-12-05' });
    W.deleteSession(db, 'x1');
    expect(book(db)).toMatchObject({ shelf: 'current', current_page: 286, finished: '' });
  });

  test('deleting an older session leaves the bookmark alone', () => {
    const db = loaded();
    W.deleteSession(db, 'lmvkfbfanzky');
    expect(book(db).current_page).toBe(286);
  });

  test('a back-dated entry does not move the bookmark', () => {
    const db = loaded();
    W.logSession(db, session({ id: 'old', at: '2026-10-01T17:00:00Z', start_page: 100, end_page: 120, splits: null }));
    expect(book(db).current_page).toBe(286);
  });

  test('editing recomputes pace, moves the bookmark and clears splits', () => {
    const db = loaded();
    W.logSession(db, session());
    W.editSession(db, 'x1', { start_page: 286, end_page: 296, seconds: 700 });
    expect(book(db).current_page).toBe(296);
    const s = readLibrary(db).sessions.at(-1)!;
    expect(s).toMatchObject({ pages: 10, pace: 70 });
    expect(s.splits).toBeUndefined();
  });

  test('invalid changes throw and change nothing', () => {
    const db = loaded();
    const before = readLibrary(db);
    expect(() => W.logSession(db, session({ end_page: 500 }))).toThrow(/ends at page 380/);
    expect(() => W.logSession(db, session({ end_page: 286 }))).toThrow();
    expect(() => W.deleteBook(db, 'b1')).toThrow(/sessions/);
    expect(() => W.updateBook(db, 'b1', { total_pages: 100 })).toThrow();
    expect(readLibrary(db)).toEqual(before);
  });

  test('lookups only fill gaps; a chosen edition replaces', () => {
    const db = loaded();
    W.enrichBook(db, 'b1', { total_pages: 999, cover: 'ol:1', author: 'Someone', meta: { publisher: 'New House' } });
    expect(book(db)).toMatchObject({ total_pages: 380, cover: 'ol:8407136', author: 'Pierce Brown' });
    expect(book(db).meta!.publisher).toBe('New House');
    W.setEdition(db, 'b1', { total_pages: 100, cover: 'ol:2' }); // too short to hold page 286
    expect(book(db)).toMatchObject({ total_pages: 380, cover: 'ol:2' });
  });

  test('deleting a book takes its notes with it', () => {
    const db = loaded();
    W.addNote(db, { id: 'n1', book_id: 'b2', kind: 'note', text: 'later', page: 3, at: '2026-12-06T00:00:00Z' });
    W.deleteBook(db, 'b2');
    expect(readLibrary(db).notes).toHaveLength(0);
  });
});

describe('the timer on disk', () => {
  const t0 = Date.parse('2026-12-09T03:00:00Z');
  const start = () => T.startLive({ sessionId: 's9', bookId: 'b1', startPage: 286, lapPages: 10, par: 60 }, t0);

  test('survives the app being killed: a new connection finds it and time kept counting', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'marg-')), 'a.db');
    const db = memoryDb(file);
    importLibrary(db, seed());
    let live = start();
    saveLive(db, live);
    live = T.lap(live, 380, readLibrary(db).sessions, t0 + 500_000)!.live;
    saveLive(db, live);
    db.close();

    const again = memoryDb(file);
    const found = readLive(again)!;
    expect(found.splits).toEqual([{ pages: 10, ms: 500_000 }]);
    expect(T.sessionMs(found, t0 + 800_000)).toBe(800_000);
    finishLive(again, 301, null, t0 + 800_000);
    expect(readLive(again)).toBeNull();
    expect(readLibrary(again).sessions.at(-1)).toMatchObject({ id: 's9', pages: 15, seconds: 800 });
    expect(readLibrary(again).sessions.at(-1)!.splits).toHaveLength(2);
  });

  test('pause stops the clock, undo folds a lap back, restart drops the running lap', () => {
    let live = T.pause(start(), t0 + 100_000);
    expect(T.lapMs(live, t0 + 900_000)).toBe(100_000);
    live = T.resume(live, t0 + 900_000);
    const lapped = T.lap(live, 380, [], t0 + 950_000)!;
    expect(lapped.verdict).toMatchObject({ n: 1, pages: 10, seconds: 150, delta: -450 });
    expect(T.lapMs(T.undoLap(lapped.live, t0 + 960_000), t0 + 960_000)).toBe(160_000);
    expect(T.lapMs(T.restartLap(lapped.live, t0 + 999_000), t0 + 999_000)).toBe(0);
    expect(T.lap(lapped.live, 380, [], t0 + 951_000)).toBeNull(); // a fumbled double tap
  });

  test('the last lap of a book is short', () => {
    expect(T.lapTarget({ ...start(), startPage: 374 }, 380)).toBe(6);
  });

  test('a failed stop keeps the timer', () => {
    const db = loaded();
    saveLive(db, start());
    expect(() => finishLive(db, 286, null, t0 + 1000_000)).toThrow();
    expect(readLive(db)).not.toBeNull();
    W.addNote(db, { id: 'n2', book_id: 'b1', session_id: 's9', kind: 'quote', text: 'x', page: 290, at: '2026-12-09T03:05:00Z' });
    discardLive(db);
    expect(readLive(db)).toBeNull();
    expect(readLibrary(db).notes[0].session_id).toBeUndefined();
  });
});

describe('import and export', () => {
  test('importing the seed twice adds nothing', () => {
    const db = loaded();
    const first = readLibrary(db);
    expect(importLibrary(db, seed())).toEqual({ books: 0, sessions: 0, notes: 0, skipped: 0 });
    expect(readLibrary(db)).toEqual(first);
    expect(first.books.map((b) => b.cover)).toEqual(['ol:8407136', 'ol:8312736', 'ol:15180063']);
    expect(first.settings.lap_pages).toBe(10);
  });

  test('a session stranded on another device merges in and moves the bookmark', () => {
    const db = loaded();
    const later = seed();
    later.laps.push({ id: 'dec6', date: '2026-12-06', at: '2026-12-07T03:00:00Z', book_id: 'b1', pages: 14, start_page: 286, end_page: 300, seconds: 900 });
    later.books[0].current_page = 300;
    expect(importLibrary(db, later).sessions).toBe(1);
    expect(book(db).current_page).toBe(300);
  });

  test('a backup restores everything into an empty app', () => {
    const db = loaded();
    W.logSession(db, session());
    W.addNote(db, { id: 'n1', book_id: 'b1', kind: 'quote', text: 'Live for more.', page: 12, at: '2026-12-06T02:10:00Z' });
    W.hideRec(db, 'OL1W');
    W.setGoals(db, 12, 20);
    const lib = readLibrary(db);
    const empty = memoryDb();
    importLibrary(empty, JSON.parse(JSON.stringify(exportLibrary(lib))));
    expect(readLibrary(empty)).toEqual(lib);
  });

  test('refuses a file that is not a library', () => {
    expect(() => importLibrary(memoryDb(), { hello: 1 })).toThrow();
  });

  const csv = [
    'Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Date Read,Date Added,Exclusive Shelf,My Review,Original Publication Year,Publisher',
    '"Dune (Dune, #1)",Frank Herbert,="0441013597",="9780441013593",5,688,2020/03/04,2020/01/01,read,"Sand.<br/>More sand.",1965,Ace',
    'Red Rising,Pierce Brown,,,4,382,,2020/01/01,read,,2014,',
  ].join('\n');

  test('Goodreads keeps series, ISBN and review, and is idempotent', () => {
    const db = loaded();
    expect(importGoodreads(db, csv)).toMatchObject({ books: 1, notes: 1 });
    expect(importGoodreads(db, csv)).toMatchObject({ books: 0, notes: 0 });
    const dune = readLibrary(db).books.find((b) => b.title === 'Dune')!;
    expect(dune).toMatchObject({ series: { name: 'Dune', position: 1 }, rating: 5, shelf: 'read', finished: '2020-03-04', current_page: 688 });
    expect(dune.meta!.isbn).toBe('9780441013593');
    expect(readLibrary(db).notes[0].text).toBe('Sand.\nMore sand.');
    expect(book(db).rating).toBe(0); // a book already here is left alone
    expect(bookKey('Dune (Dune, #1)', 'Frank Herbert')).toBe(bookKey('Dune', 'Frank Herbert'));
    expect(() => goodreadsBooks('a,b\n1,2', [])).toThrow(/Goodreads/);
  });

  describe('pre-app history in meta.history', () => {
    // A made-up book; the shape is deliberately mixed to prove values are kept as given.
    const history = { started: '2020-01-03', finished: '2020-01-19', days: 16, score: 8.5, rescore: null, notes: { source: 'sheet' } };
    const withHistory = (over: Record<string, unknown> = {}) => {
      const file = seed();
      file.books.push({ id: 'h1', title: 'A Test Book', author: 'Some Author', total_pages: 300, current_page: 300, shelf: 'read', finished: '2020-01-19', meta: { work: 'OL1W', history }, ...over });
      return file;
    };
    const h1 = (db: ReturnType<typeof memoryDb>) => book(db, 'h1');

    test('an imported book keeps its history exactly', () => {
      const db = loaded();
      expect(importLibrary(db, withHistory()).books).toBe(1);
      expect(h1(db).meta).toEqual({ work: 'OL1W', history });
    });

    test('history survives export and import into an empty app', () => {
      const db = loaded();
      importLibrary(db, withHistory());
      const lib = readLibrary(db);
      const empty = memoryDb();
      importLibrary(empty, JSON.parse(JSON.stringify(exportLibrary(lib))));
      expect(h1(empty).meta?.history).toEqual(history);
      expect(readLibrary(empty)).toEqual(lib);
    });

    test('a book with only history, no catalogue facts, keeps it', () => {
      const db = loaded();
      importLibrary(db, withHistory({ meta: { history } }));
      expect(h1(db).meta).toEqual({ history });
    });

    test('a book already here gains missing history, and keeps history it has', () => {
      const db = loaded();
      importLibrary(db, withHistory({ meta: { work: 'OL1W' } }));
      expect(h1(db).meta?.history).toBeUndefined();
      expect(importLibrary(db, withHistory()).books).toBe(0);
      expect(h1(db).meta?.history).toEqual(history);
      importLibrary(db, withHistory({ meta: { history: { score: 1 } } }));
      expect(h1(db).meta?.history).toEqual(history);
    });

    test('history that is not an object is dropped, and the book still imports', () => {
      for (const bad of [[1, 2], 'loved it', 9, null, {}]) {
        const db = loaded();
        expect(importLibrary(db, withHistory({ meta: { work: 'OL1W', history: bad } })).books).toBe(1);
        expect(h1(db).meta).toEqual({ work: 'OL1W' });
      }
    });

    test('editing, changing edition and catalogue lookups keep history', () => {
      const db = loaded();
      importLibrary(db, withHistory());
      W.updateBook(db, 'h1', { rating: 4, title: 'A Test Book, Revised' });
      expect(h1(db).meta?.history).toEqual(history);
      W.setEdition(db, 'h1', { meta: { work: 'OL2W', edition: 'OL2M', history: { score: 0 } }, total_pages: 320 });
      expect(h1(db).meta).toMatchObject({ work: 'OL2W', edition: 'OL2M', history });
      W.enrichBook(db, 'h1', { meta: { publisher: 'Somebody', history: { score: 0 } } });
      expect(h1(db).meta).toMatchObject({ publisher: 'Somebody', history });
    });

    test('a catalogue lookup cannot add history to a book without it', () => {
      const db = loaded();
      W.enrichBook(db, 'b2', { meta: { history: { score: 10 } } });
      W.setEdition(db, 'b3', { meta: { work: 'OL9W', history: { score: 10 } } });
      expect(book(db, 'b2').meta?.history).toBeUndefined();
      expect(book(db, 'b3').meta?.history).toBeUndefined();
    });
  });

  test('CSV and Markdown exports', () => {
    const db = loaded();
    W.addNote(db, { id: 'n1', book_id: 'b1', kind: 'quote', text: '=1+1', page: 12, at: '2026-12-06T02:10:00Z' });
    const lib = readLibrary(db);
    expect(sessionsCSV(lib).trim().split('\r\n')).toHaveLength(5);
    expect(libraryCSV(lib)).toContain('"Golden Son (Red Rising, #2)"');
    expect(notesMarkdown(lib)).toContain('> =1+1');
    expect(totals(lib.sessions).pages).toBe(75);
  });
});
