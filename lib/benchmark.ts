// The optional benchmark year ("Reading like 2020"): what matching it takes. The figures and the
// on/off switch live in lib/trends.ts (benchmarkOf, activeBenchmark).
export type Benchmark = { year: number; books: number };

/** Pages (and minutes, at the usual pace) a night that would match the benchmark year. */
export function matchingNight(mark: Benchmark | null, length: number, pace: number | null) {
  if (!mark) return null;
  const pages = Math.ceil((mark.books * length) / 365);
  return { pages, minutes: pace ? Math.round((pages * pace) / 60) : null };
}
