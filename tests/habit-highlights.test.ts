// Habit highlights ("December is your best month") and paging the six-month chart back in time.
import { describe, expect, test } from '@jest/globals';
import { earliestPage, habitCards, habitHighlights, monthsPage, windowStart } from '../lib/habit';
import type { Session } from '../lib/types';

const s = (date: string, pages: number, i = 0): Session => ({ id: `${date}-${i}`, date, at: `${date}T03:00:00Z`, book_id: 'b1', pages, start_page: null, end_page: null, seconds: null, pace: null });

describe('habitHighlights', () => {
  const sessions = [s('2026-10-05', 30), s('2026-10-06', 20), s('2026-11-10', 10), s('2026-12-01', 40), s('2026-12-02', 35), s('2026-12-03', 5)];

  test('happy path: the current month is the best for pages, with the biggest night', () => {
    const h = habitHighlights(sessions, '2026-12-05', 'pages');
    expect(h[0]).toBe('December is your best month yet: 80 pages.');
    expect(h).toContain('Most in one night: 40 pages, Dec 1.');
  });

  test('a past best month names the month and its total', () => {
    const h = habitHighlights([...sessions.slice(0, 3)], '2026-12-05', 'pages');
    expect(h[0]).toBe('Your best month: October, 50 pages.');
  });

  test('the sessions lens ranks months by sessions logged', () => {
    const h = habitHighlights(sessions, '2026-12-05', 'sessions');
    expect(h[0]).toBe('December is your best month yet: 3 sessions.');
    expect(h.some((x) => x.startsWith('Best week:') && x.endsWith('sessions.'))).toBe(true);
    // One session every night: no busiest-night medal, and no pages wording.
    expect(h.some((x) => x.includes('page'))).toBe(false);
  });

  test('the sessions lens counts two sessions on one night as two, and names the busiest night', () => {
    const c = habitCards([s('2026-11-01', 5), s('2026-12-01', 10, 0), s('2026-12-01', 15, 1)], '2026-12-05', 'sessions');
    expect(c[0]).toMatchObject({ kicker: 'Best month', value: '2 sessions' });
    expect(c.find((x) => x.kicker === 'Busiest night')).toMatchObject({ value: '2 sessions', detail: 'Dec 1' });
  });

  test('nothing to say with no sessions', () => {
    expect(habitHighlights([], '2026-12-05', 'pages')).toEqual([]);
  });

  test('one month of reading is not called a best month', () => {
    const h = habitHighlights([s('2026-12-01', 10), s('2026-12-02', 12)], '2026-12-05', 'pages');
    expect(h.some((x) => x.includes('best month'))).toBe(false);
  });

  test('two sessions on one night count as one night with both pages', () => {
    const h = habitHighlights([s('2026-11-01', 5), s('2026-12-01', 10, 0), s('2026-12-01', 15, 1)], '2026-12-05', 'pages');
    expect(h).toContain('Most in one night: 25 pages, Dec 1.');
  });

  test('a tie for best month goes to the more recent one', () => {
    const h = habitHighlights([s('2026-10-01', 10), s('2026-11-01', 10)], '2026-12-05', 'pages');
    expect(h[0]).toBe('Your best month: November, 10 pages.');
  });
});

describe('monthsPage', () => {
  const sessions = [s('2026-10-05', 30), s('2026-12-01', 40)];
  test('happy path: page 0 is the last six months, ending this month', () => {
    expect(monthsPage(sessions, '2026-12-05', 0).map((m) => m.key)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
  });
  test('page 1 is the six months before that', () => {
    const page = monthsPage(sessions, '2026-12-05', 1);
    expect(page.map((m) => m.key)).toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06']);
    expect(page.every((m) => !m.current)).toBe(true);
  });
  test('pages across a year boundary', () => {
    expect(monthsPage(sessions, '2027-02-10', 1).map((m) => m.key)).toEqual(['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08']);
  });
});

describe('earliestPage', () => {
  test('happy path: far enough back to reach January of the year reading began', () => {
    expect(earliestPage('2026-10-05', '2026-12-05')).toBe(1);
  });
  test('reading that began years ago pages all the way back to its first month', () => {
    expect(earliestPage('2024-03-01', '2026-12-05')).toBe(5);
  });
  test('no reading yet: just this page', () => {
    expect(earliestPage('', '2026-12-05')).toBe(0);
  });
  test('reading that began this January needs no paging', () => {
    expect(earliestPage('2026-01-03', '2026-06-05')).toBe(0);
  });
});

describe('habitCards', () => {
  const sessions = [s('2026-10-05', 30), s('2026-10-06', 20), s('2026-11-10', 10), s('2026-12-01', 40), s('2026-12-02', 35), s('2026-12-03', 5)];
  test('each card has a headline figure and a caption, and matches the sentence', () => {
    const c = habitCards(sessions, '2026-12-05', 'pages');
    expect(c[0]).toMatchObject({ kicker: 'Best month', value: '80 pages', detail: 'December, and it is this month' });
    expect(c[1]).toMatchObject({ kicker: 'Biggest night', value: '40 pages', detail: 'Dec 1' });
    expect(c.map((x) => x.text)).toEqual(habitHighlights(sessions, '2026-12-05', 'pages'));
  });
});

describe('windowStart', () => {
  test('snaps to the nearest month and stays inside the strip', () => {
    expect(windowStart(0, 50, 14)).toBe(0);
    expect(windowStart(124, 50, 14)).toBe(2);
    expect(windowStart(9999, 50, 14)).toBe(8);
    expect(windowStart(-30, 50, 14)).toBe(0);
  });
});
