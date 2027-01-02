// Pulling the year calendar past its end to reach the year beside it. The grid never scrolls across:
// the overscroll opens a gap, a ring in the gap fills with the pull, and letting go with it full
// changes the year. These run on the UI thread; the drawing is components/Calendar.

/** How far past its edge the grid has to be for the ring to be full. The scroller resists, so the finger travels about twice this. */
export const PULL_FULL = 64;
/** Once full, the ring has to empty to here before filling it is felt again, so a finger resting on the line does not buzz. */
const FELT_AGAIN = 0.8;

/** -1 is the year before, which comes from the left; 1 is the year after, from the right. */
export type Side = -1 | 1;

/** The years either side, or null past the first year read or this year. */
export function yearsBeside(year: number, first: string, today: string) {
  const now = Number(today.slice(0, 4));
  const from = first ? Math.min(Number(first.slice(0, 4)), now) : now;
  return { before: year > from ? year - 1 : null, after: year < now ? year + 1 : null };
}

/** How far past its edge the grid is: below zero past the start, above zero past the end, zero inside. */
export function pulledPast(x: number, content: number, width: number) {
  'worklet';
  const end = Math.max(0, content - width);
  return x < 0 ? x : x > end ? x - end : 0;
}

/** How full one side's ring is, 0 to 1. */
export function pullFill(past: number, side: Side) {
  'worklet';
  return Math.max(0, Math.min(1, (past * side) / PULL_FULL));
}

/** The pull to draw once the finger is off: it can shrink with the grid, never grow or start, so a fling's bounce shows nothing. */
export function letGo(past: number, now: number) {
  'worklet';
  if (past < 0) return Math.min(0, Math.max(past, now));
  return Math.max(0, Math.min(past, now));
}

/** Whether the pull counts as full for the haptic: on at full, off again only once well back. */
export function isArmed(was: boolean, fill: number) {
  'worklet';
  return fill >= 1 || (was && fill > FELT_AGAIN);
}

/** Which way letting go here turns, or 0 to spring back. */
export function turnOn(past: number, before: boolean, after: boolean): Side | 0 {
  'worklet';
  if (before && pullFill(past, -1) >= 1) return -1;
  if (after && pullFill(past, 1) >= 1) return 1;
  return 0;
}

/** The line under the grid: which year this is, and how to reach the others. */
export function yearHint(year: number, before: number | null, after: number | null) {
  if (before && after) return `${year}, pull past either end for more`;
  if (before) return `${year}, pull past January for ${before}`;
  if (after) return `${year}, pull past December for ${after}`;
  return `${year}, swipe to look back`;
}
