// The progress graph's numbers: which days get a dot, where, and what each day covered of the book.
import { describe, expect, test } from '@jest/globals';
import { bookProgress, joined, placeSessions } from '../lib/bookProgress';
import type { Book, Session } from '../lib/types';

let n = 0;
const read = (date: string, start_page: number | null, end_page: number | null, more: Partial<Session> = {}): Session => ({
  id: `s${++n}`, book_id: 'b1', date, at: `${date}T21:00:00.000Z`, start_page, end_page, pages: (end_page ?? 0) - (start_page ?? 0), seconds: null, pace: null, ...more,
});
const book = (more: Partial<Book> = {}) => ({ total_pages: 200, shelf: 'current', finished: '', ...more }) as Book;
const TODAY = '2026-12-29';

describe('dates', () => {
  test('run from the first session to today, with a dot only on days read', () => {
    const p = bookProgress(book(), [read('2026-12-19', 0, 20), read('2026-12-24', 20, 50)], TODAY)!;
    expect([p.start, p.end]).toEqual(['2026-12-19', TODAY]);
    expect(p.days.map((d) => [d.date, d.x])).toEqual([['2026-12-19', 0], ['2026-12-24', 0.5]]);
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

  test('one day read: at the left edge, or in the middle when it is today', () => {
    expect(bookProgress(book(), [read('2026-12-20', 0, 10)], TODAY)!.days.map((d) => d.x)).toEqual([0]);
    expect(bookProgress(book(), [read(TODAY, 0, 10)], TODAY)!.days.map((d) => d.x)).toEqual([0.5]);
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
    expect(p.covered).toBe(10);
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

describe('coverage', () => {
  test('each day is as long as what it read, and unread pages stay empty', () => {
    const p = bookProgress(book(), [read('2026-12-20', 0, 20), read('2026-12-22', 60, 100)], TODAY)!;
    expect(p.days.map((d) => d.fresh)).toEqual([[{ from: 0, to: 0.1 }], [{ from: 0.3, to: 0.5 }]]);
    expect(p.covered).toBe(30);
  });

  test('pages read twice count once, on the day they were first read', () => {
    const p = bookProgress(book(), [read('2026-12-20', 50, 100), read('2026-12-22', 0, 150)], TODAY)!;
    expect(p.days[1].fresh).toEqual([{ from: 0, to: 0.25 }, { from: 0.5, to: 0.75 }]);
    expect(p.days[1].read).toEqual([{ from: 0, to: 0.75 }]);
    expect(p.covered).toBe(75);
  });

  test('a full read in small pieces reaches 100%', () => {
    const list = Array.from({ length: 7 }, (_, i) => read(`2026-12-${10 + i}`, i, i + 1));
    expect(bookProgress(book({ total_pages: 7 }), list, TODAY)!.covered).toBe(100);
  });

  test('joined drops empty stretches and merges touching ones', () => {
    expect(joined([{ from: 5, to: 9 }, { from: 3, to: 3 }, { from: 0, to: 5 }])).toEqual([{ from: 0, to: 9 }]);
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

  test('marked read a few pages early: 100% that day, but the pages covered stay as logged', () => {
    const p = bookProgress(book(done), [read('2026-12-22', 0, 190)], TODAY)!;
    expect(p.days[0].percent).toBe(100);
    expect(p.covered).toBe(95);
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
