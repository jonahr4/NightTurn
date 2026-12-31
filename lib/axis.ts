// The arithmetic behind a chart's axes and touch areas, kept apart from the drawing.

/** Round marks (1, 2 or 5 times a power of ten) that take in every value, five steps at most. */
export function roundSteps(values: number[]): { ticks: number[]; decimals: number } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  // A hundredth is as fine as speeds are ever written.
  for (let exp = -2; ; exp++) {
    for (const m of [1, 2, 5]) {
      const step = m * 10 ** exp;
      let lo = Math.floor(min / step + 1e-9);
      let hi = Math.ceil(max / step - 1e-9);
      // One value sitting on a mark, or level points, still need room above and below.
      if (hi === lo) hi++;
      if (hi - lo === 1 && max - min < step / 2 && lo > 0) lo--;
      if (hi - lo > 5) continue;
      const decimals = Math.max(0, -exp);
      return { ticks: Array.from({ length: hi - lo + 1 }, (_, i) => Number(((lo + i) * step).toFixed(decimals))), decimals };
    }
  }
}

/** Days between ticks: every day, until so many fit in the width that the ticks would touch. Then weeks, and so on. */
export const tickEvery = (dayWidth: number) => [1, 7, 28, 91, 364].find((n) => n * dayWidth >= 2.5) ?? 364;

export type Zone = { left: number; width: number };
/** How far past the last dot a tap still means that day and not the line after it. */
const DAY_REACH = 28;

/**
 * Where a tap counts for each dot: anywhere nearer to it than to the next one, so close days never
 * cover each other. With a line to the finish, its area starts well clear of the last dot, or
 * halfway to the edge when the finish is too close for that.
 */
export function tapZones(dots: number[], left: number, right: number, toFinish: boolean): { days: Zone[]; finish: Zone | null } {
  const last = dots[dots.length - 1];
  const end = toFinish ? last + Math.min(DAY_REACH, (right - last) / 2) : right;
  const edge = (i: number) => (i <= 0 ? left : i >= dots.length ? end : (dots[i - 1] + dots[i]) / 2);
  return { days: dots.map((_, i) => ({ left: edge(i), width: edge(i + 1) - edge(i) })), finish: toFinish ? { left: end, width: right - end } : null };
}
