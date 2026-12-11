// The Speed view says exactly which sessions it compares, and a tapped session says more
// than its rate: how it compares with your usual, where it ranks, and its best lap.
import { describe, expect, test } from '@jest/globals';
import { countWord, ordinal, sessionDetail, thenNowTitle } from '../lib/speedWords';
import type { Session } from '../lib/types';

const s = (id: string, pages: number, seconds: number | null, splits?: { pages: number; seconds: number }[]): Session => ({
  id, book_id: 'b1', date: '2026-12-01', at: '2026-12-01T03:00:00Z', pages, start_page: 0, end_page: pages, seconds, pace: seconds ? seconds / pages : null, ...(splits ? { splits } : {}),
});

describe('countWord', () => {
  test('happy path: small counts are words', () => {
    expect(countWord(2)).toBe('two');
    expect(countWord(5)).toBe('five');
  });
  test('one', () => expect(countWord(1)).toBe('one'));
  test('beyond ten falls back to digits', () => expect(countWord(12)).toBe('12'));
  test('zero and negatives are digits, never words that lie', () => {
    expect(countWord(0)).toBe('0');
    expect(countWord(-1)).toBe('-1');
  });
});

describe('thenNowTitle', () => {
  test('happy path: faster names both sides of the comparison', () => {
    expect(thenNowTitle({ k: 2, change: 18.4 })).toBe('Your last two sessions are 18% faster than your first two');
  });
  test('slower', () => {
    expect(thenNowTitle({ k: 3, change: -7 })).toBe('Your last three sessions are 7% slower than your first three');
  });
  test('within 2% either way is level, still naming what is compared', () => {
    expect(thenNowTitle({ k: 2, change: 1.9 })).toBe('Your last two sessions are level with your first two');
    expect(thenNowTitle({ k: 2, change: -1.5 })).toBe('Your last two sessions are level with your first two');
  });
  test('one session each side reads in the singular', () => {
    expect(thenNowTitle({ k: 1, change: 30 })).toBe('Your last session is 30% faster than your first');
  });
});

describe('sessionDetail', () => {
  const list = [s('a', 10, 600), s('b', 10, 500), s('c', 20, 900, [{ pages: 10, seconds: 420 }, { pages: 10, seconds: 480 }]), s('hand', 15, null)];

  test('happy path: against the usual pace, rank among timed sessions, and the best lap', () => {
    const d = sessionDetail(list[2], list)!;
    // usual pace = 2000 s / 40 pages = 50 s a page; this one 45 s a page = 10% faster.
    expect(d.vsUsual).toBeCloseTo(11.1, 0);
    expect(d.rank).toBe(1);
    expect(d.of).toBe(3);
    expect(d.laps).toBe(2);
    expect(d.bestLap).toBe(420);
  });
  test('the slowest session ranks last and reads as slower than usual', () => {
    const d = sessionDetail(list[0], list)!;
    expect(d.rank).toBe(3);
    expect(d.vsUsual).toBeLessThan(0);
  });
  test('a session logged by hand has no detail to give', () => {
    expect(sessionDetail(list[3], list)).toBeNull();
  });
  test('the only timed session ranks first of one, with no comparison to make', () => {
    const one = [s('x', 10, 600)];
    const d = sessionDetail(one[0], one)!;
    expect(d.rank).toBe(1);
    expect(d.of).toBe(1);
    expect(d.vsUsual).toBeNull();
  });
  test('without lap splits the best lap is null and laps is zero', () => {
    const d = sessionDetail(list[1], list)!;
    expect(d.laps).toBe(0);
    expect(d.bestLap).toBeNull();
  });
});

describe('ordinal', () => {
  test('happy path', () => {
    expect([1, 2, 3, 4].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th']);
  });
  test('the teens are all th', () => {
    expect([11, 12, 13].map(ordinal)).toEqual(['11th', '12th', '13th']);
  });
  test('past twenty the endings come back', () => {
    expect([21, 22, 23, 101, 111].map(ordinal)).toEqual(['21st', '22nd', '23rd', '101st', '111th']);
  });
  test('zero', () => expect(ordinal(0)).toBe('0th'));
});
