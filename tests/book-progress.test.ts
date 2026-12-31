// The progress graph's numbers: which days get a dot and where, and where the graph starts and ends.
import { describe, expect, test } from '@jest/globals';
import { bookProgress, placeSessions, speedPoints } from '../lib/bookProgress';
import type { Book, Session } from '../lib/types';

let n = 0;
const read = (date: string, start_page: number | null, end_page: number | null, more: Partial<Session> = {}): Session => ({
  id: `s${++n}`, book_id: 'b1', date, at: `${date}T21:00:00.000Z`, start_page, end_page, pages: (end_page ?? 0) - (start_page ?? 0), seconds: null, pace: null, ...more,
});
const book = (more: Partial<Book> = {}) => ({ total_pages: 200, shelf: 'current', finished: '', ...more }) as Book;
const TODAY = '2026-12-29';

describe('dates', () => {
  test('start the day before the first session, which sits one day in', () => {
    const p = bookProgress(book(), [read('2026-12-20', 0, 20), read('2026-12-24', 20, 50)], TODAY)!;
    expect([p.start, p.end, p.span]).toEqual(['2026-12-19', TODAY, 10]);
    expect(p.days.map((d) => [d.date, d.x])).toEqual([['2026-12-20', 0.1], ['2026-12-24', 0.5]]);
  });

  test('sessions logged out of order still go in date order', () => {
    const late = read('2026-12-20', 0, 10, { at: '2026-12-28T10:00:00.000Z' });
    expect(bookProgress(book(), [read('2026-12-25', 10, 30), late], TODAY)!.days.map((d) => d.date)).toEqual(['2026-12-20', '2026-12-25']);
  });

  test('a session dated after today stays on the graph', () => {
    const p = bookProgress(book(), [read('2026-12-28', 0, 10), read('2026-12-30', 10, 20)], TODAY)!;
    expect(p.end).toBe('2026-12-30');
    expect(p.days[1].x).toBe(1);
  });

  test('one day read, today: a day in from the start, at the right edge', () => {
    expect(bookProgress(book(), [read(TODAY, 0, 10)], TODAY)).toMatchObject({ start: '2026-12-28', span: 1, days: [{ x: 1 }] });
  });
});

describe('percent for a day', () => {
  test('is where the day ended, with its sessions added up', () => {
    const [d] = bookProgress(book(), [read(TODAY, 10, 30), read(TODAY, 30, 58)], TODAY)!.days;
    // 58 of 200 is 29%, the same rounding as the rest of the app.
    expect(d).toMatchObject({ fromPercent: 5, percent: 29, at: 0.29, pages: 48, sessions: 2 });
  });

  test('a book already under way starts partway up', () => {
    const p = bookProgress(book(), [read('2026-12-20', 100, 120)], TODAY)!;
    expect(p.days[0]).toMatchObject({ fromPercent: 50, percent: 60 });
  });

  test('never passes 100%', () => {
    expect(bookProgress(book(), [read(TODAY, 190, 230)], TODAY)!.days[0]).toMatchObject({ at: 1, percent: 100 });
  });

  test('sessions with only a page count follow on from the one before', () => {
    const list = [read('2026-12-20', 0, 40), read('2026-12-21', null, null, { pages: 20 })];
    expect(placeSessions(list).get(list[1].id)).toEqual({ from: 40, to: 60 });
    expect(bookProgress(book(), list, TODAY)!.days[1].percent).toBe(30);
  });
});

describe('the expected finish', () => {
  const list = [read('2026-12-20', 0, 50)];

  test('is the right edge while the book is being read, past today', () => {
    const p = bookProgress(book(), list, TODAY, '2027-01-08')!;
    expect(p).toMatchObject({ end: '2027-01-08', expected: '2027-01-08', span: 20 });
    // The days between have no dots: nothing was logged on them.
    expect(p.days).toHaveLength(1);
  });

  test('is not drawn for a finished book, or when it is no later than the last session', () => {
    expect(bookProgress(book({ shelf: 'read', finished: '2026-12-22' }), list, TODAY, '2027-01-08')).toMatchObject({ end: '2026-12-22', expected: null });
    expect(bookProgress(book(), list, '2026-12-20', '2026-12-20')).toMatchObject({ end: '2026-12-20', expected: null });
    expect(bookProgress(book(), list, TODAY)).toMatchObject({ end: TODAY, expected: null });
  });
});

describe('the speed graph', () => {
  const timed = { seconds: 600, pace: 60 };

  test('a session sits where it began, so one from the first page is at exactly 0%', () => {
    const list = [read('2026-12-20', 0, 40, timed), read('2026-12-21', 40, 100, timed)];
    expect(speedPoints(book(), list).map((p) => p.x)).toEqual([0, 0.2]);
  });

  test('sessions without a time are left out but still count as pages read', () => {
    const list = [read('2026-12-20', null, null, { pages: 50 }), read('2026-12-21', null, null, { pages: 20, ...timed })];
    expect(speedPoints(book(), list).map((p) => p.x)).toEqual([0.25]);
  });

  test('without a page count the furthest page stands in for the end', () => {
    expect(speedPoints(book({ total_pages: 0 }), [read('2026-12-20', 0, 40, timed), read('2026-12-21', 40, 80, timed)]).map((p) => p.x)).toEqual([0, 0.5]);
  });
});

describe('a finished book', () => {
  const done = { shelf: 'read', finished: '2026-12-22' } as const;

  test('ends at 100% on the finish date, not today', () => {
    const p = bookProgress(book(done), [read('2026-12-20', 0, 100), read('2026-12-22', 100, 200)], TODAY)!;
    expect(p.end).toBe('2026-12-22');
    expect(p.days[1]).toMatchObject({ x: 1, at: 1, percent: 100 });
    expect(p.finishedOn).toBeNull();
  });

  test('marked read a few pages early: 100% that day, whatever page it stopped on', () => {
    const p = bookProgress(book(done), [read('2026-12-22', 0, 190)], TODAY)!;
    expect(p.days[0].percent).toBe(100);
  });

  test('finished on a day with no session: a mark, not a dot', () => {
    const p = bookProgress(book(done), [read('2026-12-20', 0, 190)], TODAY)!;
    expect(p.days).toHaveLength(1);
    expect(p.finishedOn).toEqual({ date: '2026-12-22', x: 1 });
  });

  test('with no finish date, or one from before the first session, ends at the last session', () => {
    for (const finished of ['', '2020-01-01']) {
      const p = bookProgress(book({ shelf: 'read', finished }), [read('2026-12-20', 0, 50), read('2026-12-23', 50, 90)], TODAY)!;
      expect([p.end, p.finishedOn, p.days[1].percent]).toEqual(['2026-12-23', null, 45]);
    }
  });
});

test('nothing to draw without sessions or a page count', () => {
  expect(bookProgress(book(), [], TODAY)).toBeNull();
  expect(bookProgress(book({ total_pages: 0 }), [read(TODAY, 0, 10)], TODAY)).toBeNull();
});
