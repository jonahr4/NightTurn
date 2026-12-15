// The badge catalog: what earns each kind, how far along the rest are, which book earned each one,
// and that streak and nights badges are never pinned to a single book.
import { describe, expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { badgeBoard, badgeName, badgesOnBook, badgeStory, badgeTile, FAMILIES, MARKS, newlyEarned, progressOf, standing } from '../lib/badges';
import { milestones } from '../lib/insights';
import { earned, quickness, type BadgeKind } from '../lib/trends';
import { DEFAULT_SETTINGS, type Book, type Library, type Session } from '../lib/types';

const book = (id: string, over: Partial<Book> = {}): Book => ({ id, title: `T ${id}`, author: `A ${id}`, total_pages: 300, current_page: 0, shelf: 'current', rating: 0, cover: '', target_date: '', added: '2025-01-01', finished: '', ...over });
let n = 0;
const sess = (book_id: string, date: string, pages: number, seconds: number | null, over: Partial<Session> = {}): Session => ({
  id: `s${n++}`, book_id, date, at: `${date}T22:00:00.000Z`, pages, start_page: 0, end_page: pages, seconds, pace: seconds === null ? null : seconds / pages, ...over,
});
const lib = (books: Book[], sessions: Session[]): Library => ({ books, sessions, notes: [], hidden: [], settings: DEFAULT_SETTINGS });
const ids = (l: Library) => earned(l).map((e) => e.id);
const byId = (l: Library, id: string) => earned(l).find((e) => e.id === id)!;
const nights = (from: number, count: number, book_id = 'a', month = '2025-03') => Array.from({ length: count }, (_, i) => sess(book_id, `${month}-${String(from + i).padStart(2, '0')}`, 5, 300));

describe('earning', () => {
  test('one sitting: by the clock and by the page, on the session that did it', () => {
    const l = lib([book('a'), book('b')], [sess('a', '2025-01-01', 20, 29 * 60), sess('b', '2025-01-02', 55, 65 * 60)]);
    expect(ids(l)).toEqual(expect.arrayContaining(['sitting-30', 'sitting-60', 'haul-25', 'haul-50']));
    expect(ids(l)).not.toContain('sitting-120');
    expect(ids(l)).not.toContain('haul-100');
    expect(byId(l, 'sitting-60')).toMatchObject({ book_id: 'b', date: '2025-01-02' });
    expect(byId(l, 'haul-25').book_id).toBe('b');
  });

  test('a session logged by hand never earns a sitting badge, however many pages', () => {
    const l = lib([book('a')], [sess('a', '2025-01-01', 120, null)]);
    expect(ids(l).filter((i) => i.startsWith('sitting'))).toEqual([]);
    expect(ids(l)).toContain('haul-100');
  });

  test('nights read count different nights, not sessions, and not in a row', () => {
    const spread = Array.from({ length: 10 }, (_, i) => sess('a', `2025-0${1 + (i % 9)}-${String(1 + i * 2).padStart(2, '0')}`, 5, null));
    const twice = [...spread, sess('a', spread[0].date, 5, null)];
    expect(ids(lib([book('a')], twice))).toContain('nights-10');
    expect(ids(lib([book('a')], spread.slice(0, 9)))).not.toContain('nights-10');
  });

  test('laps count the splits across every session, and land on the session that crossed', () => {
    const split = { pages: 5, seconds: 300 };
    const l = lib([book('a'), book('b')], [sess('a', '2025-01-01', 30, 1800, { splits: Array(6).fill(split) }), sess('b', '2025-01-02', 30, 1800, { splits: Array(6).fill(split) })]);
    expect(byId(l, 'laps-10')).toMatchObject({ book_id: 'b', date: '2025-01-02' });
  });

  test('quicker than your own average: needs two timed sessions before it and ten pages', () => {
    // 60 s/page, 60 s/page, then 45 s/page: 25% quicker.
    const base = [sess('a', '2025-01-01', 10, 600), sess('a', '2025-01-02', 10, 600)];
    const l = lib([book('a'), book('b')], [...base, sess('b', '2025-01-03', 20, 900)]);
    expect(ids(l)).toEqual(expect.arrayContaining(['quick-10', 'quick-20']));
    expect(ids(l)).not.toContain('quick-30');
    expect(byId(l, 'quick-20').book_id).toBe('b');
    // Too short a session, or nothing to beat yet, earns nothing.
    expect(quickness({ pages: 9, seconds: 100 }, 20, 1200, 2)).toBe(0);
    expect(quickness({ pages: 20, seconds: 600 }, 10, 600, 1)).toBe(0);
    expect(quickness({ pages: 20, seconds: 1500 }, 20, 1200, 2)).toBe(0);
  });

  test('books finished go by finish date, imported finishes included, each credited to its book', () => {
    const books = [1, 2, 3, 4, 5].map((i) => book(`r${i}`, { shelf: 'read', finished: `2024-0${6 - i}-01` }));
    const l = lib(books, []);
    expect(byId(l, 'books-1')).toMatchObject({ book_id: 'r5', date: '2024-01-01', text: 'First book finished' });
    expect(byId(l, 'books-5')).toMatchObject({ book_id: 'r1', date: '2024-05-01', text: '5 books finished' });
    // No sessions, so no finished-book page for an import.
    expect(ids(l).filter((i) => i.startsWith('finished-'))).toEqual([]);
  });

  test('badges follow the calendar, not the order sessions were typed in', () => {
    const late = sess('b', '2025-01-05', 60, null);
    const early = sess('a', '2025-01-01', 60, null);
    const l = lib([book('a'), book('b')], [late, early]);
    expect(byId(l, 'pages-50').book_id).toBe('a');
    expect(byId(l, 'pages-100').book_id).toBe('b');
  });

  test('every earned badge has a catalog name that matches its own text', () => {
    const books = [book('a', { shelf: 'read', finished: '2025-03-20' })];
    const l = lib(books, [...nights(1, 14), sess('a', '2025-03-20', 120, 7200, { splits: Array(12).fill({ pages: 10, seconds: 600 }) })]);
    for (const e of earned(l)) expect(e.text).toBe(badgeName(e.kind, e.value, books[0]));
  });
});

describe('book attribution', () => {
  const l = lib([book('a'), book('b')], [sess('a', '2025-03-01', 30, 1900), sess('b', '2025-03-02', 30, 1900), sess('b', '2025-03-03', 5, 100)]);

  test('a book shows the badges its own sessions earned', () => {
    expect(badgesOnBook(l, 'a').map((e) => e.id)).toEqual(expect.arrayContaining(['first', 'sitting-30', 'haul-25']));
    expect(badgesOnBook(l, 'b').map((e) => e.id)).toEqual(expect.arrayContaining(['pages-50', 'hours-1']));
  });

  test('streak and nights badges belong to no book: never on a book page, and the story says so', () => {
    for (const id of ['a', 'b']) expect(badgesOnBook(l, id).some((e) => e.kind === 'streak' || e.kind === 'nights')).toBe(false);
    const s = badgeStory(l, 'streak-3', '2025-03-03')!;
    expect(s.global).toBe(true);
    expect(s.bookId).toBeNull();
    expect(s.lines[s.lines.length - 1]).toBe('This one belongs to your reading as a whole, not to one book. That night it was T b.');
    expect(badgeTile(l, 'streak-3', '2025-03-03')!.bookId).toBeNull();
  });

  test('a book badge names its book in the story and the tile', () => {
    const s = badgeStory(l, 'sitting-30', '2025-03-03')!;
    expect(s).toMatchObject({ bookId: 'a', global: false });
    expect(s.lines[0]).toBe('On Mar 1, 2025 you read 30 pages of T a in one go, 32m on the clock.');
    expect(badgeTile(l, 'hours-1', '2025-03-03')!.bookId).toBe('b');
  });
});

describe('progress', () => {
  const l = lib([book('a', { current_page: 150 })], [sess('a', '2025-03-01', 40, 2400), sess('a', '2025-03-02', 35, 1200)]);
  const st = standing(l, '2025-03-02');

  test('standing reads the log as it is', () => {
    expect(st).toMatchObject({ sessions: 2, pages: 75, timedSeconds: 3600, streak: 2, longest: 2, nights: 2, longestSitting: 2400, biggestSitting: 40, laps: 0, books: 0 });
  });

  test('each locked badge reports where you are against its own mark', () => {
    expect(progressOf('pages', 100, st)).toMatchObject({ now: 75, to: 100, pct: 75, of: '75 of 100 pages', left: '25 pages to go' });
    expect(progressOf('hours', 5, st)).toMatchObject({ pct: 20, left: '4h 0m to go' });
    expect(progressOf('streak', 7, st)).toMatchObject({ now: 2, to: 7, left: '5 more nights in a row' });
    expect(progressOf('sitting', 60, st)).toMatchObject({ pct: (40 / 60) * 100, of: 'Longest so far 40m of 1 hour' });
    expect(progressOf('haul', 50, st)).toMatchObject({ pct: 80, left: '10 more pages in one session' });
    expect(progressOf('books', 1, st)).toMatchObject({ pct: 0, left: '1 book to go' });
    expect(progressOf('finished', 1, st, l.books[0])).toMatchObject({ pct: 50, of: 'Page 150 of 300, 50%', left: '150 pages to go' });
  });

  test('progress never runs past 100 or under 0', () => {
    for (const kind of Object.keys(MARKS) as BadgeKind[])
      for (const m of MARKS[kind]) {
        const p = progressOf(kind, m, st);
        expect(p.pct).toBeGreaterThanOrEqual(0);
        expect(p.pct).toBeLessThanOrEqual(100);
      }
  });

  test('the board: every mark once, earned ones full, closest started first', () => {
    const board = badgeBoard(l, '2025-03-02');
    const tiles = board.families.flatMap((f) => f.tiles);
    const marks = (Object.keys(MARKS) as BadgeKind[]).reduce((s, k) => s + MARKS[k].length, 0);
    // Plus one finished-book page for the book on the go.
    expect(board.total).toBe(marks + 1);
    expect(new Set(tiles.map((t) => t.id)).size).toBe(tiles.length);
    for (const t of tiles) if (t.earned) expect(t.progress.pct).toBe(100);
    expect(board.earned).toBe(earned(l).length);
    expect(board.closest.every((t) => !t.earned && t.progress.pct > 0)).toBe(true);
    expect(board.closest.map((t) => t.progress.pct)).toEqual([...board.closest.map((t) => t.progress.pct)].sort((a, b) => b - a));
    expect(board.closest[0].id).toBe('haul-50');
  });

  test('every family has at least one kind, and every kind with marks is in a family', () => {
    const kinds = FAMILIES.flatMap((f) => f.kinds);
    for (const k of Object.keys(MARKS) as BadgeKind[]) expect(kinds).toContain(k);
  });
});

describe('next badge', () => {
  test('a streak with no run going tonight points at the next one not yet earned', () => {
    const l = lib([book('a')], [sess('a', '2025-03-01', 5, 300), sess('a', '2025-03-02', 5, 300)]);
    expect(badgeStory(l, 'streak-2', '2025-03-10')!.next).toMatchObject({ text: '3 nights in a row', left: '3 more nights in a row', pct: 0 });
  });
});

describe('ids', () => {
  const l = lib([book('a')], [sess('a', '2025-03-01', 10, 600)]);
  test('an id the app has never had is null, not a made-up badge', () => {
    for (const id of ['pages-51', 'nope-10', 'pages', 'finished-zzz', '']) expect(badgeTile(l, id, '2025-03-01')).toBeNull();
  });
  test('a locked badge opens with what it takes', () => {
    expect(badgeTile(l, 'nights-30', '2025-03-01')).toMatchObject({ earned: null, global: true, needs: 'Read on 30 different nights. They do not need to be in a row.' });
    expect(badgeTile(l, 'finished-a', '2025-03-01')).toMatchObject({ earned: null, bookId: 'a', name: 'Finished T a' });
  });
});

describe('the moment after Stop', () => {
  test('newly earned is the difference the session made', () => {
    const before = lib([book('a')], [sess('a', '2025-03-01', 40, 1200)]);
    const after = { ...before, sessions: [...before.sessions, sess('a', '2025-03-02', 20, 600)] };
    expect(newlyEarned(before, after).map((e) => e.id).sort()).toEqual(['pages-50', 'streak-2']);
    expect(newlyEarned(after, after)).toEqual([]);
  });
});

describe('within reach aims at real badges', () => {
  test('the pages and hours marks are badges in the catalog, and the finish of a book you have read is its badge', () => {
    const l = lib([book('a', { current_page: 280 })], [sess('a', '2025-03-01', 75, 5000)]);
    const list = milestones(l, '2025-03-01');
    const pages = list.find((m) => m.id === 'pages')!;
    const hours = list.find((m) => m.id === 'hours')!;
    expect(pages.badge).toBe('pages-100');
    expect(hours.badge).toBe('hours-5');
    expect(list.find((m) => m.id === 'book-a')!.badge).toBe('finished-a');
    for (const m of list) if (m.badge) expect(badgeTile(l, m.badge, '2025-03-01')).not.toBeNull();
  });
});

describe("Jonah's seeded library", () => {
  // The bundled seed (seed/library.json) keeps its sessions under `laps`.
  const raw = JSON.parse(readFileSync(join(__dirname, '../seed/library.json'), 'utf8'));
  const seed: Library = { books: raw.books, sessions: raw.laps, notes: raw.notes ?? [], hidden: raw.hidden ?? [], settings: { ...DEFAULT_SETTINGS, ...raw.settings } };
  const today = '2026-12-15';

  test('lights up a believable mix: a handful earned on Red Rising, the rest in progress', () => {
    const got = ids(seed);
    expect(got).toEqual(expect.arrayContaining(['first', 'pages-50', 'hours-1', 'streak-2', 'sitting-30', 'haul-25', 'quick-10']));
    const board = badgeBoard(seed, today);
    expect(board.earned).toBe(got.length);
    expect(board.closest.length).toBeGreaterThan(3);
    const rr = seed.books.find((b) => b.title === 'Red Rising')!;
    expect(badgesOnBook(seed, rr.id).map((e) => e.id)).not.toContain('streak-2');
    expect(badgesOnBook(seed, rr.id).length).toBe(got.length - 1);
  });
});
