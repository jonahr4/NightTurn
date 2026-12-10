// How the Speed view picks the sessions it compares, and what it is allowed to say about them.
// Corner cases from Jonah's PR #9 comments: breaks mid-book, two books at once, very few
// sessions, sessions on the same day, outliers, and sessions typed in out of order.
import { describe, expect, test } from '@jest/globals';
import { bookTrendNote, bookTrendTitle, breakWords, comparedLine } from '../lib/speedWords';
import { bookTrend, chronological, thenNow } from '../lib/trends';
import { insights } from '../lib/insights';
import { DEFAULT_SETTINGS, type Library, type Session } from '../lib/types';

let n = 0;
/** A session on `date`, `pages` read in `seconds`. `at` defaults to that evening. */
const s = (date: string, pages: number, seconds: number | null, book = 'b1', at?: string): Session => ({
  id: `s${++n}`,
  book_id: book,
  date,
  at: at ?? `${date}T21:00:00.000Z`,
  pages,
  start_page: 0,
  end_page: null,
  seconds,
  pace: seconds ? seconds / pages : null,
});
const titles: Record<string, string> = { b1: 'Red Rising', b2: 'Dune', b3: 'Piranesi' };
const title = (id: string) => titles[id] ?? '';

describe('chronological', () => {
  test('happy path: oldest day first', () => {
    const a = s('2026-11-02', 10, 600);
    const b = s('2026-11-01', 10, 600);
    expect(chronological([a, b]).map((x) => x.id)).toEqual([b.id, a.id]);
  });
  test('same day: the order they were logged', () => {
    const late = s('2026-11-01', 10, 600, 'b1', '2026-11-01T23:00:00.000Z');
    const early = s('2026-11-01', 10, 600, 'b1', '2026-11-01T08:00:00.000Z');
    expect(chronological([late, early]).map((x) => x.id)).toEqual([early.id, late.id]);
  });
  test('a back-dated entry logged later still sorts by its own day', () => {
    const today = s('2026-11-10', 10, 600);
    const backDated = s('2026-11-03', 10, 600, 'b1', '2026-11-11T09:00:00.000Z');
    expect(chronological([today, backDated])[0].id).toBe(backDated.id);
  });
  test('empty and does not reorder the caller’s list', () => {
    expect(chronological([])).toEqual([]);
    const list = [s('2026-11-02', 1, 60), s('2026-11-01', 1, 60)];
    const ids = list.map((x) => x.id);
    chronological(list);
    expect(list.map((x) => x.id)).toEqual(ids);
  });
});

describe('thenNow: which sessions the headline compares', () => {
  test('happy path: up to five each side, earliest against latest, across every book', () => {
    const list = Array.from({ length: 12 }, (_, i) => s(`2026-11-${String(i + 1).padStart(2, '0')}`, 10, 600 - i * 20, i % 2 ? 'b2' : 'b1'));
    const t = thenNow(list)!;
    expect(t.k).toBe(5);
    expect(t.early.map((x) => x.id)).toEqual(list.slice(0, 5).map((x) => x.id));
    expect(t.late.map((x) => x.id)).toEqual(list.slice(-5).map((x) => x.id));
    expect(t.change).toBeGreaterThan(0);
  });
  test('not always two: the count grows with the data, capped at five', () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => s(`2026-10-${String(i + 1).padStart(2, '0')}`, 10, 600));
    expect([2, 3, 4, 5, 6, 7, 9, 10, 11, 30].map((c) => thenNow(many(c))!.k)).toEqual([1, 1, 2, 2, 3, 3, 4, 5, 5, 5]);
  });
  test('no sessions, or one timed session: nothing to compare', () => {
    expect(thenNow([])).toBeNull();
    expect(thenNow([s('2026-11-01', 10, 600)])).toBeNull();
  });
  test('sessions logged by hand without a time are left out entirely', () => {
    const t = thenNow([s('2026-11-01', 10, 600), s('2026-11-02', 30, null), s('2026-11-03', 10, 300)])!;
    expect(t.k).toBe(1);
    expect(t.change).toBeCloseTo(100);
  });
  test('three sessions: first against last, the middle one sits out so nothing is counted twice', () => {
    const [a, b, c] = [s('2026-11-01', 10, 600), s('2026-11-02', 10, 60), s('2026-11-03', 10, 300)];
    const t = thenNow([a, b, c])!;
    expect(t.early.map((x) => x.id)).toEqual([a.id]);
    expect(t.late.map((x) => x.id)).toEqual([c.id]);
    expect(t.change).toBeCloseTo(100);
  });
  test('order is by the day read, not the order typed in', () => {
    const slowNov = s('2026-11-01', 10, 900, 'b1', '2026-12-09T10:00:00.000Z'); // back-dated, logged last
    const fastDec = s('2026-12-08', 10, 300, 'b1', '2026-12-08T21:00:00.000Z');
    const t = thenNow([fastDec, slowNov])!;
    expect(t.early[0].id).toBe(slowNov.id);
    expect(t.change).toBeCloseTo(200);
  });
  test('two sessions on the same day count as two sessions, in the order logged', () => {
    const morning = s('2026-11-01', 10, 600, 'b1', '2026-11-01T08:00:00.000Z');
    const night = s('2026-11-01', 10, 300, 'b1', '2026-11-01T22:00:00.000Z');
    const t = thenNow([night, morning])!;
    expect(t.early[0].id).toBe(morning.id);
    expect(t.thenDay).toBe(t.nowDay);
  });
  test('two books at once: each side lists the books it drew from, and says when they differ', () => {
    const t = thenNow([s('2026-11-01', 10, 600, 'b2'), s('2026-11-02', 10, 600, 'b1'), s('2026-11-03', 10, 300, 'b1'), s('2026-11-04', 10, 300, 'b1')])!;
    expect(t.thenBooks).toEqual(['b2', 'b1']);
    expect(t.nowBooks).toEqual(['b1']);
    expect(t.sameBooks).toBe(false);
  });
  test('one book only: sameBooks', () => {
    const t = thenNow([s('2026-11-01', 10, 600), s('2026-11-20', 10, 300)])!;
    expect(t.sameBooks).toBe(true);
    expect(t.thenBooks).toEqual(['b1']);
  });
  test('an outlier is weighed by its pages, not as a whole vote: a 1 page slip barely moves a side', () => {
    const t = thenNow([s('2026-11-01', 30, 1800), s('2026-11-02', 1, 600), s('2026-11-03', 30, 1800), s('2026-11-04', 30, 1800)])!;
    // First side: 2400 s over 31 pages, about 77 s a page, against 60 s a page. Averaging the two
    // sessions' paces instead would have said 330 s a page and a 450% swing.
    expect(t.then).toBeCloseTo(2400 / 31);
    expect(t.change).toBeCloseTo(29, 0);
  });
  test('a long break between the two sides is reported as the days between them', () => {
    const t = thenNow([s('2026-10-01', 10, 600), s('2026-12-01', 10, 600)])!;
    expect(t.thenDay).toBe('2026-10-01');
    expect(t.nowDay).toBe('2026-12-01');
  });
});

describe('bookTrend: "faster as Red Rising went on"', () => {
  test('happy path: only that book’s sessions, its first half against its second half', () => {
    const list = [s('2026-11-01', 10, 800), s('2026-11-02', 10, 700), s('2026-11-03', 10, 400), s('2026-11-04', 10, 400)];
    const t = bookTrend(list, 'b1')!;
    expect(t.k).toBe(2);
    expect(t.sessions).toBe(4);
    expect(t.change).toBeCloseTo((1500 / 800 - 1) * 100);
  });
  test('two books at once: the other book’s sessions never mix in', () => {
    const list = [s('2026-11-01', 10, 600, 'b1'), s('2026-11-01', 10, 60, 'b2'), s('2026-11-02', 10, 3000, 'b2'), s('2026-11-03', 10, 300, 'b1')];
    const t = bookTrend(list, 'b1')!;
    expect(t.sessions).toBe(2);
    expect(t.change).toBeCloseTo(100);
    expect(bookTrend(list, 'b2')!.change).toBeCloseTo(-98);
  });
  test('one session: no claim', () => {
    const t = bookTrend([s('2026-11-01', 10, 600)], 'b1')!;
    expect(t.k).toBe(0);
    expect(t.change).toBeNull();
  });
  test('a book with no timed sessions, or an unknown book: null', () => {
    expect(bookTrend([s('2026-11-01', 10, null)], 'b1')).toBeNull();
    expect(bookTrend([s('2026-11-01', 10, 600)], 'nope')).toBeNull();
    expect(bookTrend([], 'b1')).toBeNull();
  });
  test('odd count: equal halves, the middle session sits out (it used to join the second half)', () => {
    const list = [s('2026-11-01', 10, 600), s('2026-11-02', 10, 60), s('2026-11-03', 10, 300)];
    const t = bookTrend(list, 'b1')!;
    expect(t.k).toBe(1);
    expect(t.change).toBeCloseTo(100);
  });
  test('order is by the day read, even when typed in out of order', () => {
    const t = bookTrend([s('2026-11-05', 10, 300, 'b1', '2026-11-05T21:00:00.000Z'), s('2026-11-01', 10, 600, 'b1', '2026-11-06T09:00:00.000Z')], 'b1')!;
    expect(t.change).toBeCloseTo(100);
  });
  test('a break mid-book: the longest gap between any two sessions of this book, timed or not', () => {
    const list = [s('2026-10-22', 2, 270), s('2026-10-23', 17, 1216), s('2026-10-26', 16, 1052), s('2026-11-10', 5, null, 'b1'), s('2026-12-05', 40, 2553), s('2026-11-20', 10, 600, 'b2')];
    const t = bookTrend(list, 'b1')!;
    // Oct 26 to Nov 10 is 15 days, Nov 10 to Dec 5 is 25: the hand-logged night breaks the gap.
    expect(t.longestBreak).toBe(25);
    expect(t.k).toBe(2);
  });
  test('the real Red Rising sessions: 21% faster across a 40-day break', () => {
    const list = [s('2026-10-22', 2, 270), s('2026-10-23', 17, 1216), s('2026-10-26', 16, 1052), s('2026-12-05', 40, 2553)];
    const t = bookTrend(list, 'b1')!;
    expect(Math.round(t.change!)).toBe(21);
    expect(t.longestBreak).toBe(40);
  });
  test('every session on the same day: no break', () => {
    const t = bookTrend([s('2026-11-01', 10, 600), s('2026-11-01', 10, 300, 'b1', '2026-11-01T23:00:00.000Z')], 'b1')!;
    expect(t.longestBreak).toBe(0);
  });
});

describe('words for the comparisons', () => {
  test('breakWords: nothing under two weeks, then weeks, then months', () => {
    expect(breakWords(0)).toBeNull();
    expect(breakWords(13)).toBeNull();
    expect(breakWords(14)).toBe('2-week');
    expect(breakWords(40)).toBe('6-week');
    expect(breakWords(59)).toBe('8-week');
    expect(breakWords(60)).toBe('2-month');
    expect(breakWords(400)).toBe('13-month');
  });

  test('bookTrendTitle: happy path, slower, level, and one session', () => {
    const base = { sessions: 4, k: 2, then: 80, now: 64, longestBreak: 0 };
    expect(bookTrendTitle({ ...base, change: 25 }, 'Red Rising')).toBe('25% faster as Red Rising went on');
    expect(bookTrendTitle({ ...base, change: -10.4 }, 'Red Rising')).toBe('10% slower as Red Rising went on');
    expect(bookTrendTitle({ ...base, change: 1.9 }, 'Red Rising')).toBe('Holding steady through Red Rising');
    expect(bookTrendTitle({ ...base, sessions: 1, k: 0, change: null }, 'Red Rising')).toBe('One session into Red Rising');
  });

  test('bookTrendNote names the sessions compared, a break, and early days', () => {
    const base = { sessions: 10, k: 5, then: 80, now: 64, change: 25, longestBreak: 0 };
    expect(bookTrendNote(base)).toBe('Your last five sessions in this book against your first five. Pages a minute, by how far in you were.');
    expect(bookTrendNote({ ...base, longestBreak: 40 })).toBe('Your last five sessions in this book against your first five, with a 6-week break along the way. Pages a minute, by how far in you were.');
    expect(bookTrendNote({ ...base, sessions: 2, k: 1 })).toBe('Your last session in this book against your first. Early days, so expect this to move. Pages a minute, by how far in you were.');
    expect(bookTrendNote({ ...base, sessions: 1, k: 0, change: null })).toBe('Pages a minute, by how far in you were.');
  });

  test('comparedLine: one book says so; different books warn the books may account for it', () => {
    const one = thenNow([s('2026-11-01', 10, 600), s('2026-11-02', 10, 600), s('2026-11-20', 10, 300), s('2026-11-21', 10, 300)])!;
    expect(comparedLine(one, title)).toBe('First two: Nov 1 to Nov 2. Last two: Nov 20 to Nov 21. All in Red Rising.');
    const mixed = thenNow([s('2026-11-01', 10, 600, 'b2'), s('2026-11-02', 10, 600, 'b3'), s('2026-11-20', 10, 300), s('2026-11-21', 10, 300)])!;
    expect(comparedLine(mixed, title)).toBe('First two: Nov 1 to Nov 2, Dune and Piranesi. Last two: Nov 20 to Nov 21, Red Rising. Some books read faster than others, so part of this may be the books.');
  });

  test('comparedLine: a single session a side and a single day read naturally', () => {
    const t = thenNow([s('2026-11-01', 10, 600, 'b2'), s('2026-11-01', 10, 300, 'b1', '2026-11-01T23:00:00.000Z')])!;
    expect(comparedLine(t, title)).toBe('First: Nov 1, Dune. Last: Nov 1, Red Rising. Some books read faster than others, so part of this may be the books.');
  });

  test('comparedLine: a book that was since deleted is left out of the list, never shown blank', () => {
    const t = thenNow([s('2026-11-01', 10, 600, 'gone'), s('2026-11-02', 10, 300, 'b1')])!;
    expect(comparedLine(t, title)).toBe('First: Nov 1. Last: Nov 2, Red Rising. Some books read faster than others, so part of this may be the books.');
  });
});

describe('the Speed card on Tonight', () => {
  const lib = (sessions: Session[]): Library => ({ books: [], sessions, notes: [], hidden: [], settings: DEFAULT_SETTINGS });
  const card = (sessions: Session[]) => insights(lib(sessions), undefined, '2026-12-10').find((x) => x.kind === 'Speed');
  test('happy path: two a side and faster, named like the Speed view', () => {
    expect(card([s('2026-11-01', 10, 600), s('2026-11-02', 10, 600), s('2026-11-20', 10, 300), s('2026-11-21', 10, 300)])?.text).toBe('Your last two sessions are 100% faster than your first two.');
  });
  test('one session a side is too thin for Tonight, however big the change', () => {
    expect(card([s('2026-11-01', 10, 900), s('2026-11-02', 10, 300)])).toBeUndefined();
    expect(card([s('2026-11-01', 10, 900), s('2026-11-02', 10, 600), s('2026-11-03', 10, 300)])).toBeUndefined();
  });
  test('slower or under 3% faster: no card', () => {
    expect(card([s('2026-11-01', 10, 300), s('2026-11-02', 10, 300), s('2026-11-20', 10, 600), s('2026-11-21', 10, 600)])).toBeUndefined();
    expect(card([s('2026-11-01', 10, 600), s('2026-11-02', 10, 600), s('2026-11-20', 10, 590), s('2026-11-21', 10, 590)])).toBeUndefined();
  });
  test('no sessions: no card', () => expect(card([])).toBeUndefined());
});
