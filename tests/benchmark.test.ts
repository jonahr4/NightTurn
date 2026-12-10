// The benchmark year is optional and off unless the reader sets one. It lives in one module,
// so it can be removed cleanly later.
import { describe, expect, test } from '@jest/globals';
import { benchmarkOf, matchingNight } from '../lib/benchmark';
import { DEFAULT_SETTINGS, type Library } from '../lib/types';

const lib = (benchmark?: { year: number; books: number }): Library => ({ books: [], sessions: [], notes: [], hidden: [], settings: { ...DEFAULT_SETTINGS, ...(benchmark ? { benchmark } : {}) } });

describe('benchmarkOf', () => {
  test('happy path: the year the reader set', () => {
    expect(benchmarkOf(lib({ year: 2020, books: 50 }))).toEqual({ year: 2020, books: 50 });
  });
  test('off by default: no hard-coded 2020', () => {
    expect(benchmarkOf(lib())).toBeNull();
  });
  test('a benchmark of zero books is the same as none', () => {
    expect(benchmarkOf(lib({ year: 2020, books: 0 }))).toBeNull();
  });
  test('a malformed stored value is ignored', () => {
    expect(benchmarkOf(lib({ year: Number.NaN, books: 50 }))).toBeNull();
  });
});

describe('matchingNight', () => {
  test('happy path: pages a night to read that many books of a typical length', () => {
    expect(matchingNight({ year: 2020, books: 50 }, 292, null)).toEqual({ pages: 40, minutes: null });
  });
  test('with a usual pace it says minutes too', () => {
    expect(matchingNight({ year: 2020, books: 50 }, 292, 60)).toEqual({ pages: 40, minutes: 40 });
  });
  test('no benchmark, nothing to match', () => {
    expect(matchingNight(null, 292, 60)).toBeNull();
  });
});
