// How the Speed view picks the sessions it compares, and what it is allowed to say about them.
// Per book only (Jonah, PR #9 round 2): a dense book's pace says nothing about a light one's.
// Long breaks stay in the comparison and are noted; rereads add one line against the last read.
import { describe, expect, test } from '@jest/globals';
import { breakWords, comparedLine, rereadNote, thenNowTitle } from '../lib/speedWords';
import { chronological, reads, thenNow } from '../lib/trends';
import { insights } from '../lib/insights';
import { DEFAULT_SETTINGS, type Book, type Library, type Session } from '../lib/types';

let n = 0;
/** A session on `date`, `pages` read in `seconds`. `at` defaults to that evening. */
const s = (date: string, pages: number, seconds: number | null, book = 'b1', at?: string, from = 0): Session => ({
  id: `s${++n}`,
  book_id: book,
  date,
  at: at ?? `${date}T21:00:00.000Z`,
  pages,
  start_page: from,
  end_page: from + pages,
  seconds,
  pace: seconds ? seconds / pages : null,
});
const titles: Record<string, string> = { b1: 'Red Rising', b2: 'Dune', b3: 'Piranesi' };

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

const day = (i: number) => `2026-11-${String(i).padStart(2, '0')}`;
/** `n` sessions in b1 on consecutive days at `seconds` for 10 pages. */
const run = (n: number, seconds: number, book = 'b1', from = 1) => Array.from({ length: n }, (_, i) => s(day(from + i), 10, seconds, book));

describe('thenNow: one book at a time', () => {
  test('happy path: up to five a side, that book only, earliest against latest', () => {
    const t = thenNow([...run(12, 600), ...run(2, 100, 'b2', 13)], 'b1')!;
    expect(t.k).toBe(5);
    expect(t.then).toBe(60);
    expect(t.now).toBe(60);
    expect(t.early.every((x) => x.book_id === 'b1')).toBe(true);
  });
  test('a dense old book never leaks in: the other book is ignored whatever its pace', () => {
    const dense = [s('2026-10-01', 10, 1200, 'b2'), s('2026-10-02', 10, 1200, 'b2')];
    const light = [s('2026-11-01', 10, 600), s('2026-11-02', 10, 600), s('2026-11-20', 10, 300), s('2026-11-21', 10, 300)];
    const t = thenNow([...dense, ...light], 'b1')!;
    expect(t.then).toBe(60);
    expect(t.now).toBe(30);
    expect(Math.round(t.change!)).toBe(100);
    expect(thenNow([...dense, ...light], 'b2')!.change).toBeCloseTo(0);
  });
  test('not always two: the count grows with the book’s data, capped at five', () => {
    const ks = [2, 3, 4, 5, 6, 7, 9, 10, 11, 30].map((n) => thenNow(run(n, 600), 'b1')!.k);
    expect(ks).toEqual([1, 1, 2, 2, 3, 3, 4, 5, 5, 5]);
  });
  test('a new book with one session, or none, or an unknown book: nothing to compare, no fallback to other books', () => {
    expect(thenNow([...run(10, 600, 'b2'), s('2026-11-20', 10, 300)], 'b1')).toBeNull();
    expect(thenNow(run(10, 600, 'b2'), 'b1')).toBeNull();
    expect(thenNow([], 'b1')).toBeNull();
    expect(thenNow(run(4, 600), 'nope')).toBeNull();
  });
  test('sessions logged by hand without a time are left out entirely', () => {
    expect(thenNow([s('2026-11-01', 10, 600), s('2026-11-02', 10, null), s('2026-11-03', 10, null)], 'b1')).toBeNull();
    expect(thenNow([s('2026-11-01', 10, 600), s('2026-11-02', 10, null), s('2026-11-03', 10, 300)], 'b1')!.k).toBe(1);
  });
  test('three sessions: first against last, the middle one sits out', () => {
    const t = thenNow([s('2026-11-01', 10, 600), s('2026-11-02', 10, 1), s('2026-11-03', 10, 300)], 'b1')!;
    expect([t.k, t.then, t.now]).toEqual([1, 60, 30]);
  });
  test('order is by the day read, not the order typed in; same-day sessions in the order logged', () => {
    const typed = [s('2026-11-10', 10, 300), s('2026-11-01', 10, 600, 'b1', '2026-11-11T09:00:00.000Z')];
    const t = thenNow(typed, 'b1')!;
    expect([t.then, t.now]).toEqual([60, 30]);
    const same = [s('2026-11-01', 10, 600, 'b1', '2026-11-01T08:00:00.000Z'), s('2026-11-01', 10, 300, 'b1', '2026-11-01T20:00:00.000Z')];
    expect([thenNow(same, 'b1')!.then, thenNow(same, 'b1')!.now]).toEqual([60, 30]);
  });
  test('an outlier is weighed by its pages: a 1 page slip barely moves a side', () => {
    const t = thenNow([s('2026-11-01', 30, 1800), s('2026-11-02', 1, 600), s('2026-11-03', 30, 1800), s('2026-11-04', 30, 1800)], 'b1')!;
    expect(t.then).toBeCloseTo(2400 / 31);
  });
});

describe('a long break stays in the comparison and is reported', () => {
  const gap = (days: number) => [s('2026-10-01', 10, 600), s('2026-10-02', 10, 600), s(`2026-10-${String(2 + days).padStart(2, '0')}`, 10, 300), s(`2026-10-${String(3 + days).padStart(2, '0')}`, 10, 300)];
  test('the math ignores the break: sessions after it are still the book', () => {
    const t = thenNow(gap(20), 'b1')!;
    expect(t.k).toBe(2);
    expect(Math.round(t.change!)).toBe(100);
    expect(t.longestBreak).toBe(20);
  });
  test('the real Red Rising sessions: 21% faster across a 40-day break', () => {
    const t = thenNow([s('2026-10-22', 2, 270), s('2026-10-23', 17, 1216), s('2026-10-26', 16, 1052), s('2026-12-05', 40, 2553)], 'b1')!;
    expect(Math.round(t.change!)).toBe(21);
    expect(t.longestBreak).toBe(40);
  });
  test('an untimed session in the middle breaks a gap up', () => {
    const t = thenNow([s('2026-10-01', 10, 600), s('2026-10-10', 10, null), s('2026-10-20', 10, 600), s('2026-10-21', 10, 600)], 'b1')!;
    expect(t.longestBreak).toBe(10);
  });
  test('every session on one day: no break', () => {
    expect(thenNow([s('2026-11-01', 10, 600), s('2026-11-01', 10, 300, 'b1', '2026-11-01T22:00:00.000Z')], 'b1')!.longestBreak).toBe(0);
  });
  test('breakWords: exactly 13 days says nothing, exactly 14 says 2-week, then weeks, then months', () => {
    expect(breakWords(0)).toBeNull();
    expect(breakWords(13)).toBeNull();
    expect(breakWords(14)).toBe('2-week');
    expect(breakWords(40)).toBe('6-week');
    expect(breakWords(59)).toBe('8-week');
    expect(breakWords(60)).toBe('2-month');
    expect(breakWords(200)).toBe('7-month');
  });
  test('comparedLine notes the break at exactly the threshold, and not one day under', () => {
    expect(comparedLine(thenNow(gap(13), 'b1')!)).not.toMatch(/break/);
    expect(comparedLine(thenNow(gap(14), 'b1')!)).toMatch(/A 2-week break in between\.$/);
  });
  test('comparedLine: sessions named by day, plural and singular, one short line', () => {
    expect(comparedLine(thenNow(run(4, 600), 'b1')!)).toBe('First two: Nov 1 to Nov 2. Last two: Nov 3 to Nov 4.');
    expect(comparedLine(thenNow([s('2026-11-01', 10, 600), s('2026-11-01', 10, 300, 'b1', '2026-11-01T22:00:00.000Z')], 'b1')!)).toBe('First: Nov 1. Last: Nov 1.');
  });
});

describe('rereads: one line against the last read, comparison untouched', () => {
  // A 100 page book: a read is sessions of 25 pages from page 0 to the end.
  const read = (first: number, secs: number, extra: Partial<Session> = {}) =>
    [0, 25, 50, 75].map((from, i) => ({ ...s(day(first + i), 25, secs, 'b1', undefined, from), ...extra }));
  const t = (list: Session[]) => thenNow(list, 'b1', 100)!;
  test('happy path: the second read is 25% faster than the first', () => {
    const list = [...read(1, 1000), ...read(10, 800)];
    expect(Math.round(t(list).reread!.change)).toBe(25);
    expect(rereadNote(t(list))).toBe('25% faster than last time');
  });
  test('the comparison itself does not change: still first against last within the book', () => {
    const list = [...read(1, 1000), ...read(10, 800)];
    expect(t(list).k).toBe(4);
    expect(t(list).then).toBeCloseTo(40);
    expect(t(list).now).toBeCloseTo(32);
  });
  test('slower, and about the same, say so plainly', () => {
    expect(rereadNote(t([...read(1, 800), ...read(10, 1000)]))).toBe('20% slower than last time');
    expect(rereadNote(t([...read(1, 1000), ...read(10, 1005)]))).toBe('About the same pace as last time');
  });
  test('a reread still going says so far', () => {
    const list = [...read(1, 1000), ...read(10, 800).slice(0, 2)];
    expect(rereadNote(t(list))).toBe('25% faster than last time so far');
  });
  test('a first read has no reread line', () => {
    expect(t(read(1, 1000)).reread).toBeNull();
    expect(rereadNote(t(read(1, 1000)))).toBe('');
  });
  test('no timed prior read: nothing, never a guess', () => {
    const list = [...read(1, 0).map((x) => ({ ...x, seconds: null, pace: null })), ...read(10, 800)];
    expect(t(list).reread).toBeNull();
    expect(rereadNote(t(list))).toBe('');
  });
  test('a prior read timed for under half the book: nothing', () => {
    const prior = read(1, 1000).map((x, i) => (i === 0 ? x : { ...x, seconds: null, pace: null }));
    expect(t([...prior, ...read(10, 800)]).reread).toBeNull();
  });
  test('a reread with no timed session yet: nothing', () => {
    const list = [...read(1, 1000), ...read(10, 800).slice(0, 1).map((x) => ({ ...x, seconds: null, pace: null }))];
    expect(thenNow(list, 'b1', 100)!.reread).toBeNull();
  });
  test('without the page count, or without page numbers, it is one read', () => {
    expect(thenNow([...read(1, 1000), ...read(10, 800)], 'b1')!.reread).toBeNull();
    const unnumbered = [...read(1, 1000), ...read(10, 800)].map((x) => ({ ...x, start_page: null, end_page: null }));
    expect(t(unnumbered).reread).toBeNull();
  });
  test('reads: a late catch-up session after finishing is not a new read; one starting near the front is', () => {
    expect(reads(read(1, 1000).concat(s('2026-12-20', 5, 300, 'b1', undefined, 90)), 100)).toHaveLength(1);
    expect(reads(read(1, 1000).concat(s('2026-12-20', 5, 300, 'b1', undefined, 25)), 100)).toHaveLength(2);
    expect(reads([], 100)).toEqual([]);
  });
  test('only this book’s sessions count as its reads', () => {
    const other = read(5, 300).map((x) => ({ ...x, book_id: 'b2' }));
    expect(t([...read(1, 1000), ...other]).reread).toBeNull();
  });
});

describe('headline words', () => {
  test('names the book when given one', () => {
    expect(thenNowTitle({ k: 2, change: 21.4 }, 'Red Rising')).toBe('Your last two sessions are 21% faster than your first two in Red Rising');
    expect(thenNowTitle({ k: 2, change: 0.5 }, 'Dune')).toBe('Your last two sessions are level with your first two in Dune');
  });
});

describe('the Speed card on Tonight', () => {
  const book = (id: string, name: string, total = 300): Book => ({ id, title: name, author: '', total_pages: total, current_page: 0, shelf: 'current', rating: 0, cover: '', target_date: '', added: '', finished: '' });
  const lib = (sessions: Session[]): Library => ({ books: [book('b1', 'Red Rising'), book('b2', 'Dune')], sessions, notes: [], hidden: [], settings: DEFAULT_SETTINGS });
  const card = (sessions: Session[]) => insights(lib(sessions), undefined, '2026-12-10').find((x) => x.kind === 'Speed');
  test('happy path: two a side and faster, in the latest book', () => {
    expect(card([s('2026-11-01', 10, 600), s('2026-11-02', 10, 600), s('2026-11-20', 10, 300), s('2026-11-21', 10, 300)])?.text).toBe('Your last two sessions are 100% faster than your first two in Red Rising.');
  });
  test('per book: a slow start in another book does not make this book look fast', () => {
    const other = [s('2026-10-01', 10, 1200, 'b2'), s('2026-10-02', 10, 1200, 'b2')];
    expect(card([...other, s('2026-11-20', 10, 300), s('2026-11-21', 10, 300)])).toBeUndefined();
  });
  test('a new book with one session says nothing, even after a long history in others', () => {
    expect(card([...run(10, 900, 'b2'), s('2026-11-20', 10, 300)])).toBeUndefined();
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
