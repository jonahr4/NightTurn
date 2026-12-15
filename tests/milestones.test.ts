// "Within reach": each milestone carries where you are and the mark in the same unit, so the card's
// bar is honest and the words cannot read as a range ("145 pages to 250 pages"). This merges the
// PR #10 and PR #15 shapes: PR #15's card fields (need, goal, from, at, to) plus PR #10's `of` line.
import { describe, expect, test } from '@jest/globals';
import { milestones } from '../lib/insights';
import { DEFAULT_SETTINGS, type Book, type Library, type Session } from '../lib/types';

const book = (id: string, over: Partial<Book> = {}): Book => ({
  id, title: id, author: 'A', total_pages: 300, current_page: 0, shelf: 'want', rating: 0, cover: '', target_date: '', added: '2026-01-01', finished: '', ...over,
});
const session = (date: string, pages: number, seconds: number | null = null): Session => ({
  id: `s${date}${pages}`, date, at: `${date}T03:00:00Z`, book_id: 'b', pages, start_page: null, end_page: null, seconds, pace: seconds ? seconds / pages : null,
});
const lib = (books: Book[], sessions: Session[]): Library => ({ books, sessions, notes: [], hidden: [], settings: DEFAULT_SETTINGS });
const find = (list: ReturnType<typeof milestones>, id: string) => list.find((m) => m.id === id)!;

describe('milestones', () => {
  test('pages logged: 105 of 250, with what is left said once and plainly', () => {
    const m = find(milestones(lib([], [session('2026-12-01', 60), session('2026-12-02', 45)]), '2026-12-02'), 'pages');
    expect(m).toMatchObject({ kind: 'pages', goal: '250 pages logged', need: '145 pages', at: 105, to: 250, of: '105 of 250 pages so far' });
    expect(m.text).toBe('145 more pages until 250 pages logged');
    expect(m.text).not.toMatch(/\d+ pages to \d+ pages/);
  });

  test('a book: the bar runs to the next quarter page, not to the end of the book', () => {
    const m = find(milestones(lib([book('Dune', { shelf: 'current', current_page: 120 })], []), '2026-12-02'), 'book-Dune');
    expect(m).toMatchObject({ kind: 'book', goal: '50% of Dune', need: '30 pages', from: 75, at: 120, to: 150, of: 'Page 120 of 150, the 50% page', bookId: 'Dune' });
  });

  test('the last stretch of a book is its finish', () => {
    const m = find(milestones(lib([book('Dune', { shelf: 'current', current_page: 280 })], []), '2026-12-02'), 'book-Dune');
    expect(m).toMatchObject({ goal: 'Finish Dune', need: '20 pages', at: 280, to: 300, of: 'Page 280 of 300' });
  });

  test('hours on the clock count timed seconds against the mark', () => {
    const m = find(milestones(lib([], [session('2026-12-02', 30, 3 * 3600)]), '2026-12-02'), 'hours');
    expect(m).toMatchObject({ kind: 'hours', goal: '5 hours on the clock', need: '2h 0m', at: 3 * 3600, to: 5 * 3600, of: '3h 0m of 5 hours timed so far' });
    expect(m.text).toBe('2h 0m more timed reading until 5 hours on the clock');
  });

  test('a streak one short of the record', () => {
    const nights = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-12-01', '2026-12-02'].map((d) => session(d, 10));
    const m = find(milestones(lib([], nights), '2026-12-02'), 'streak');
    expect(m).toMatchObject({ kind: 'streak', goal: 'Longest streak ever (4 nights)', need: '2 more nights', at: 2, to: 4, of: '2 of 4 nights in a row' });
  });

  test('every milestone is short of its mark, so its bar is never full or past it', () => {
    const list = milestones(lib([book('Dune', { shelf: 'current', current_page: 10 })], [session('2026-12-02', 999, 600)]), '2026-12-02');
    expect(list.length).toBeGreaterThan(1);
    for (const m of list) expect(m.at).toBeLessThan(m.to);
  });
});
