// Badges: every earned milestone has a stable id, a face to print, and a story built only from the
// sessions on record.
import { describe, expect, test } from '@jest/globals';
import { badgeFace, badgeLabel, badgeStory } from '../lib/badges';
import { earned, PAGE_MARKS } from '../lib/trends';
import { DEFAULT_SETTINGS, type Book, type Library, type Session } from '../lib/types';

const book = (id: string, over: Partial<Book> = {}): Book => ({ id, title: `T ${id}`, author: `A ${id}`, total_pages: 300, current_page: 0, shelf: 'current', rating: 0, cover: '', target_date: '', added: '2025-01-01', finished: '', ...over });
let n = 0;
const sess = (book_id: string, date: string, pages: number, seconds: number | null): Session => ({ id: `s${n++}`, book_id, date, at: `${date}T22:00:00.000Z`, pages, start_page: 0, end_page: pages, seconds, pace: seconds === null ? null : seconds / pages });
const lib = (books: Book[], sessions: Session[]): Library => ({ books, sessions, notes: [], hidden: [], settings: DEFAULT_SETTINGS });

describe('ids', () => {
  test('are unique and stable across calls', () => {
    const l = lib([book('a', { shelf: 'read', finished: '2025-02-03' })], [sess('a', '2025-02-01', 60, 3600), sess('a', '2025-02-02', 60, 3600), sess('a', '2025-02-03', 60, 3600)]);
    const ids = earned(l).map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(earned(l).map((b) => b.id)).toEqual(ids);
    expect(ids).toEqual(expect.arrayContaining(['first', 'pages-50', 'pages-100', 'hours-1', 'streak-2', 'streak-3', 'finished-a']));
  });
});

describe('faces', () => {
  const at = (kind: Parameters<typeof badgeFace>[0]['kind'], value: number) => badgeFace({ id: 'x', kind, value, date: '2025-01-01', text: '', book_id: 'a' });
  test('big page counts stay short enough for the medal', () => {
    expect(at('pages', 1000).figure).toBe('1k');
    expect(at('pages', 7500).figure).toBe('7.5k');
    expect(at('pages', 20000).figure).toBe('20k');
    for (const m of PAGE_MARKS) expect(at('pages', m).figure.length).toBeLessThanOrEqual(4);
  });
  test('hours, streaks and the first session', () => {
    expect(at('hours', 5)).toEqual({ figure: '5h', unit: 'timed' });
    expect(at('hours', 1).unit).toBe('timed');
    expect(at('streak', 7)).toEqual({ figure: '7', unit: 'in a row' });
    // Every unit fits under the wheel on the smallest page without shrinking.
    for (const k of ['pages', 'hours', 'streak', 'nights', 'sitting', 'haul', 'quick', 'laps', 'books', 'first'] as const) expect(at(k, 1).unit.length).toBeLessThanOrEqual(9);
    expect(at('first', 1).figure).toBe('1st');
  });
  test('labels under the medal never repeat the unit', () => {
    const b = (kind: Parameters<typeof badgeLabel>[0]['kind'], value: number, text = '') => badgeLabel({ id: 'x', kind, value, date: '2025-01-01', text, book_id: 'a' });
    expect(b('hours', 1)).toBe('1 hour timed');
    expect(b('hours', 24)).toBe('24 hours timed');
    expect(b('pages', 1000)).toBe('1,000 pages');
    expect(b('finished', 1, 'Finished Red Rising')).toBe('Red Rising');
  });
});

describe('stories', () => {
  const sessions = [sess('a', '2025-02-01', 30, 1800), sess('a', '2025-02-02', 30, 1800), sess('b', '2025-02-03', 50, null)];
  const l = lib([book('a', { shelf: 'read', finished: '2025-02-02' }), book('b')], sessions);

  test('an unknown id is null, not a made-up badge', () => {
    expect(badgeStory(l, 'pages-999999', '2025-02-03')).toBeNull();
  });
  test('the first session names the book and its pages', () => {
    const s = badgeStory(l, 'first', '2025-02-03')!;
    expect(s.lines[0]).toBe('Your first session on the clock: 30 pages of T a in 30m.');
    expect(s.ladder).toBeNull();
    expect(s.bookId).toBe('a');
  });
  test('a page badge says where you are now and how far the next one is', () => {
    const s = badgeStory(l, 'pages-100', '2025-02-03')!;
    expect(s.lines).toEqual(['You passed 100 pages during a session of T b.', 'You are at 110 pages now.']);
    expect(s.next).toEqual({ text: '250 pages logged', left: '140 pages to go', pct: (10 / 150) * 100 });
    expect(s.ladder).toMatchObject({ earned: 2, total: PAGE_MARKS.length, reached: 100 });
  });
  test('hours count timed sessions only', () => {
    const s = badgeStory(l, 'hours-1', '2025-02-03')!;
    expect(s.lines[1]).toBe('You have timed 1h 0m in all.');
    expect(s.next?.text).toBe('5 hours of timed reading');
  });
  test('a finished book tells its sessions, pages, time and pace', () => {
    const s = badgeStory(l, 'finished-a', '2025-02-03')!;
    expect(s.lines).toEqual(['You finished T a by A a on Feb 2, 2025.', '2 sessions and 60 pages logged, 1h 0m on the clock.', '60.0 seconds a page while timed.', 'From your first logged session to the last page: Feb 1, 2025 to Feb 2, 2025.']);
    expect(s.when).toBe('Earned Sunday, Feb 2, 2025');
  });
  test('a streak badge reports the current and longest runs', () => {
    const s = badgeStory(l, 'streak-3', '2025-02-03')!;
    expect(s.lines[1]).toBe('Your streak right now is 3 nights; your longest is 3.');
    expect(s.next?.text).toBe('7 nights in a row');
  });
  test('the top of a ladder has no next badge', () => {
    const big = lib([book('a')], [sess('a', '2025-01-01', 60000, null)]);
    expect(badgeStory(big, `pages-${PAGE_MARKS[PAGE_MARKS.length - 1]}`, '2025-01-01')!.next).toBeNull();
  });
  test('a badge whose book was deleted still reads honestly', () => {
    const gone = lib([], [sess('x', '2025-01-01', 60, null)]);
    const s = badgeStory(gone, 'pages-50', '2025-01-01')!;
    expect(s.lines[0]).toBe('You passed 50 pages during a session of a book no longer on your shelves.');
    expect(s.bookId).toBeNull();
  });
});
