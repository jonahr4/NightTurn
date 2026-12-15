// The benchmark year is optional and can be switched off. matchingNight lives in lib/benchmark.ts.
import { describe, expect, test } from '@jest/globals';
import { matchingNight } from '../lib/benchmark';
import { activeBenchmark } from '../lib/trends';
import { DEFAULT_SETTINGS, type Library } from '../lib/types';

const lib = (benchmark?: { year: number; books: number; off?: boolean }): Library => ({ books: [], sessions: [], notes: [], hidden: [], settings: { ...DEFAULT_SETTINGS, ...(benchmark ? { benchmark } : {}) } });

describe('activeBenchmark', () => {
  test('happy path: the year the reader set', () => {
    expect(activeBenchmark(lib({ year: 2019, books: 40 }))).toEqual({ year: 2019, books: 40 });
  });
  test('switched off, there is nothing to compare with (the figures are kept)', () => {
    expect(activeBenchmark(lib({ year: 2019, books: 40, off: true }))).toBeNull();
  });
  test('a benchmark of zero books is the same as none', () => {
    expect(activeBenchmark(lib({ year: 2020, books: 0 }))).toBeNull();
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
