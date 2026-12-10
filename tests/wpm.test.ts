// Words a minute from scanned books, and storing a book's scan.
import { describe, expect, test } from '@jest/globals';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { applyRecord, readRecord } from '../lib/sync/records';
import type { Book, Library, Session } from '../lib/types';
import { sessionWpm, wordStats, wordsLeft, wordsPerPage, wpmFor } from '../lib/wpm';
import { memoryDb, seed } from './sqlite';

const scan = (per_page: number) => ({ per_page, samples: [per_page], at: '2026-12-09' });
const book = (id: string, per_page?: number, over: Partial<Book> = {}): Book => ({
  id, title: id, author: '', total_pages: 300, current_page: 100, shelf: 'current', rating: 0, cover: '', target_date: '', added: '2026-12-01', finished: '',
  ...(per_page ? { meta: { words: scan(per_page) } } : {}), ...over,
});
let n = 0;
const sess = (book_id: string, pages: number, seconds: number | null, date = '2026-12-05'): Session => ({
  id: `s${++n}`, date, at: `${date}T03:00:${String(n).padStart(2, '0')}Z`, book_id, pages, start_page: null, end_page: null, seconds, pace: seconds ? seconds / pages : null,
});
const lib = (books: Book[], sessions: Session[]): Library => ({ books, sessions, notes: [], hidden: [], settings: { lap_pages: 10, goals: { books_year: 0, pages_day: 0 }, theme: 'night' } });

describe('sessionWpm', () => {
  test('pages a minute times words a page', () => {
    // 10 pages in 10 minutes at 300 words a page: 300 wpm.
    expect(sessionWpm(sess('a', 10, 600), 300)).toBe(300);
  });
  test('no scan, no number', () => {
    expect(sessionWpm(sess('a', 10, 600), null)).toBeNull();
  });
  test('an untimed session has no speed', () => {
    expect(sessionWpm(sess('a', 10, null), 300)).toBeNull();
  });
  test('wordsPerPage reads the scan', () => {
    expect(wordsPerPage(book('a', 280))).toBe(280);
    expect(wordsPerPage(book('a'))).toBeNull();
    expect(wordsPerPage(undefined)).toBeNull();
  });
});

describe('wordStats', () => {
  test('no scanned books: nothing to say, and says how much was left out', () => {
    const s = wordStats(lib([book('a')], [sess('a', 10, 600)]));
    expect(s).toMatchObject({ overall: null, best: null, sessions: [], books: [], skipped: 1 });
  });

  test('only sessions in scanned books count; each book uses its own words a page', () => {
    const l = lib([book('dense', 400), book('light', 200), book('none')], [sess('dense', 10, 600), sess('light', 10, 300), sess('none', 50, 60)]);
    const s = wordStats(l);
    expect(s.sessions.map((x) => x.wpm)).toEqual([400, 400]);
    expect(s.skipped).toBe(1);
    // 4000 + 2000 words in 15 minutes.
    expect(s.overall).toBe(400);
  });

  test('overall is weighted by time, not a mean of sessions', () => {
    const l = lib([book('a', 300)], [sess('a', 10, 600), sess('a', 60, 1800)]);
    // (3000 + 18000) words / 40 minutes = 525, where the mean of 300 and 600 would be 450.
    expect(wordStats(l).overall).toBe(525);
  });

  test('untimed sessions are left out; best needs 5 pages', () => {
    const l = lib([book('a', 300)], [sess('a', 10, null), sess('a', 4, 60), sess('a', 10, 600)]);
    const s = wordStats(l);
    expect(s.sessions).toHaveLength(2);
    expect(s.best?.wpm).toBe(300);
  });

  test('books are ranked fastest first by words a minute', () => {
    const l = lib([book('slow', 250), book('fast', 400)], [sess('slow', 10, 600), sess('fast', 10, 600)]);
    expect(wordStats(l).books.map((b) => [b.book.id, b.wpm])).toEqual([['fast', 400], ['slow', 250]]);
  });
});

describe('wpmFor and wordsLeft', () => {
  test("a book's own speed once it has 10 timed pages", () => {
    const l = lib([book('a', 300), book('b', 300)], [sess('a', 10, 300), sess('b', 10, 1200)]);
    expect(wpmFor(l, l.books[0])).toBe(600);
  });

  test('otherwise the speed across scanned books', () => {
    const l = lib([book('a', 300), book('b', 300)], [sess('a', 20, 1200), sess('b', 4, 60)]);
    expect(wpmFor(l, l.books[1])).toBe((6000 + 1200) / 21);
  });

  test('never borrows from unscanned books', () => {
    const l = lib([book('a'), book('b', 300)], [sess('a', 50, 600)]);
    expect(wpmFor(l, l.books[1])).toBeNull();
  });

  test('words left: pages left times words a page, at the words-a-minute speed', () => {
    const l = lib([book('a', 300, { total_pages: 300, current_page: 100 })], [sess('a', 10, 600)]);
    expect(wordsLeft(l, l.books[0])).toEqual({ words: 60000, wpm: 300, seconds: 12000 });
  });

  test('no scan, no total, finished or no speed: no words estimate', () => {
    expect(wordsLeft(lib([book('a')], [sess('a', 10, 600)]), book('a'))).toBeNull();
    expect(wordsLeft(lib([book('a', 300, { total_pages: 0 })], [sess('a', 10, 600)]), book('a', 300, { total_pages: 0 }))).toBeNull();
    const done = book('a', 300, { shelf: 'read', current_page: 300 });
    expect(wordsLeft(lib([done], [sess('a', 10, 600)]), done)).toBeNull();
    expect(wordsLeft(lib([book('a', 300)], []), book('a', 300))).toBeNull();
  });
});

describe('storing a scan', () => {
  const loaded = () => {
    const db = memoryDb();
    importLibrary(db, seed());
    return db;
  };
  const get = (db: ReturnType<typeof memoryDb>, id = 'b1') => readLibrary(db).books.find((b) => b.id === id)!;

  test('saves, replaces on rescan, and clears', () => {
    const db = loaded();
    W.setWords(db, 'b1', { per_page: 0, samples: [280, 300, 290], at: '2026-12-09' });
    expect(get(db).meta?.words).toEqual({ per_page: 290, samples: [280, 300, 290], at: '2026-12-09' });
    W.setWords(db, 'b1', { per_page: 0, samples: [250, 260, 255], at: '2026-12-10' });
    expect(get(db).meta?.words?.per_page).toBe(255);
    W.setWords(db, 'b1', null);
    expect(get(db).meta?.words).toBeUndefined();
    expect(get(db).meta?.work).toBeTruthy();
  });

  test('a bad scan is refused and changes nothing', () => {
    const db = loaded();
    const before = get(db);
    expect(() => W.setWords(db, 'b1', { per_page: 1, samples: [], at: '2026-12-09' })).toThrow();
    expect(get(db)).toEqual(before);
  });

  test('catalogue lookups never bring or replace a scan; a new edition keeps it', () => {
    const db = loaded();
    W.setWords(db, 'b1', { per_page: 0, samples: [280], at: '2026-12-09' });
    W.enrichBook(db, 'b1', { meta: { publisher: 'Elsewhere', words: scan(999) } as never });
    expect(get(db).meta?.words?.per_page).toBe(280);
    W.enrichBook(db, 'b2', { meta: { words: scan(999) } as never });
    expect(get(db, 'b2').meta?.words).toBeUndefined();
    W.setEdition(db, 'b1', { meta: { work: 'OL9W', edition: 'OL9M', words: scan(999) } as never, total_pages: 400 });
    expect(get(db).meta?.words?.per_page).toBe(280);
  });

  test('travels in a backup and through iCloud with its book', () => {
    const db = loaded();
    W.setWords(db, 'b1', { per_page: 0, samples: [280, 300], at: '2026-12-09' });
    const copy = memoryDb();
    importLibrary(copy, exportLibrary(readLibrary(db)));
    expect(get(copy).meta?.words?.per_page).toBe(290);

    const other = loaded();
    applyRecord(other, readRecord(db, 'book', 'b1', 9, 'phone'));
    expect(get(other).meta?.words?.samples).toEqual([280, 300]);
  });
});
