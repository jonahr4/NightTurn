// The optional benchmark year ("Reading like 2020"). Off unless the reader sets one, and kept
// in this one module so it can be removed cleanly if a better comparison replaces it.
import type { Library } from './types';

export type Benchmark = { year: number; books: number };

/** The year the reader chose to measure against, or null. There is no default. */
export function benchmarkOf(lib: Pick<Library, 'settings'>): Benchmark | null {
  const b = lib.settings.benchmark;
  return b && Number.isInteger(b.year) && Number.isInteger(b.books) && b.books > 0 ? b : null;
}

/** Pages (and minutes, at the usual pace) a night that would match the benchmark year. */
export function matchingNight(mark: Benchmark | null, length: number, pace: number | null) {
  if (!mark) return null;
  const pages = Math.ceil((mark.books * length) / 365);
  return { pages, minutes: pace ? Math.round((pages * pace) / 60) : null };
}
