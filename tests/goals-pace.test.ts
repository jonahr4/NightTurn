// A general yearly goal with dynamic pacing: pages a night needed from here, and whether the
// recent pace is ahead, on track or behind, in plain words. Never invents a pace.
import { describe, expect, test } from '@jest/globals';
import { yearPace } from '../lib/goals';
import { DEFAULT_SETTINGS, type Book, type Library, type Session } from '../lib/types';

const book = (id: string, over: Partial<Book> = {}): Book => ({
  id, title: id, author: 'A', total_pages: 300, current_page: 0, shelf: 'want', rating: 0, cover: '', target_date: '', added: '2026-01-01', finished: '', ...over,
});
const session = (date: string, pages: number, i = 0): Session => ({
  id: `s${date}${i}`, date, at: `${date}T03:00:00Z`, book_id: 'r', pages, start_page: null, end_page: null, seconds: pages * 60, pace: 60,
});
const lib = (over: { goal?: number; year?: number; books?: Book[]; sessions?: Session[] } = {}): Library => ({
  books: over.books ?? [], sessions: over.sessions ?? [], notes: [], hidden: [],
  settings: { ...DEFAULT_SETTINGS, goals: { books_year: over.goal ?? 0, pages_day: 0, year: over.year ?? 2026 } },
});
// Every night for the 28 nights up to and including `today`, `pages` pages.
const nightly = (today: string, pages: number, nights = 28) =>
  Array.from({ length: nights }, (_, i) => session(new Date(Date.parse(`${today}T12:00:00Z`) - i * 864e5).toISOString().slice(0, 10), pages));
const finished = (n: number, year = '2026') => Array.from({ length: n }, (_, i) => book(`f${i}`, { shelf: 'read', finished: `${year}-0${1 + (i % 9)}-15`, current_page: 300 }));

describe('yearPace', () => {
  test('no goal, no pace', () => {
    expect(yearPace(lib(), '2026-06-01')).toBeNull();
  });

  test('happy path: on track when the recent pages a night match what is needed', () => {
    // 30 books, 15 done by July 2 (day 183 of 365), 15 left of 300 pages = 4,500 pages over 183 nights: 25 a night.
    const p = yearPace(lib({ goal: 30, books: finished(15), sessions: nightly('2026-07-02', 25) }), '2026-07-02')!;
    expect(p.done).toBe(15);
    expect(p.left).toBe(15);
    expect(p.nightsLeft).toBe(183);
    expect(p.pagesNight).toBe(25);
    expect(p.status).toBe('on');
    expect(p.words).toBe("You're right on track.");
  });

  test('ahead: says it finishes early and when, from the recent pace', () => {
    const p = yearPace(lib({ goal: 30, books: finished(15), sessions: nightly('2026-07-02', 50) }), '2026-07-02')!;
    expect(p.status).toBe('ahead');
    expect(p.words).toMatch(/^At your current pace you finish early, around (Sep|Oct) \d+\.$/);
  });

  test('behind: names the pages a night that gets there and what it has been lately', () => {
    const p = yearPace(lib({ goal: 30, books: finished(15), sessions: nightly('2026-07-02', 10) }), '2026-07-02')!;
    expect(p.status).toBe('behind');
    expect(p.words).toBe('About 25 pages a night gets you there. Lately it has been 10 a night.');
  });

  test('pages already read in the books in hand count toward what is left', () => {
    const inHand = [book('r', { shelf: 'current', current_page: 200 })];
    const p = yearPace(lib({ goal: 2, books: inHand, sessions: nightly('2026-12-01', 5) }), '2026-12-01')!;
    // Book in hand: 100 left. Second book: 300. 400 pages over 31 nights.
    expect(p.pagesLeft).toBe(400);
    expect(p.pagesNight).toBe(13);
  });

  test('a goal already reached says so and needs nothing more', () => {
    const p = yearPace(lib({ goal: 10, books: finished(12) }), '2026-08-01')!;
    expect(p.status).toBe('done');
    expect(p.pagesNight).toBe(0);
    expect(p.words).toBe('Goal reached: 12 of 10 books.');
  });

  test('with under a week of reading on record it does not call a pace', () => {
    const p = yearPace(lib({ goal: 30, sessions: nightly('2026-03-01', 40, 3) }), '2026-03-01')!;
    expect(p.status).toBe('early');
    expect(p.recent).toBeNull();
    expect(p.words).toMatch(/pages a night gets you there/);
  });

  test('books finished in other years do not count', () => {
    const p = yearPace(lib({ goal: 5, books: finished(3, '2025') }), '2026-02-01')!;
    expect(p.done).toBe(0);
  });

  test('on Dec 31 there is one night left, never zero', () => {
    const p = yearPace(lib({ goal: 2, books: finished(1), sessions: nightly('2026-12-31', 300) }), '2026-12-31')!;
    expect(p.nightsLeft).toBe(1);
    expect(p.pagesNight).toBe(300);
  });

  test('where you would be by today on an even pace, for the meter', () => {
    const p = yearPace(lib({ goal: 365 }), '2026-01-10')!;
    expect(p.expected).toBeCloseTo(10, 5);
  });

  test('a leap year has 366 nights', () => {
    expect(yearPace(lib({ goal: 1, year: 2028 }), '2028-01-01')!.nightsLeft).toBe(366);
  });
});
