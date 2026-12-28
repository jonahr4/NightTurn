// The timer's clock faces: their names, and where the hands point. Drawn by components/ClockFace.
export type ClockFaceName = 'original' | 'dial' | 'hybrid';
export const CLOCK_FACES: ClockFaceName[] = ['original', 'dial', 'hybrid'];

/** Seconds each hand takes to go round once. */
export const TURN = { second: 60, minute: 3600, hour: 43_200 } as const;
export type Hand = keyof typeof TURN;
/** How long the hands take to wind back when a lap starts over. */
export const REWIND_MS = 850;

const degrees = (hand: Hand, seconds: number) => ((seconds % TURN[hand]) / TURN[hand]) * 360;

/** The lap started over: a new lap, or Restart lap. */
export const isRewind = (from: number, to: number) => to < from && to <= 1;

/**
 * Where a hand starts and ends, in degrees, as the lap goes from one whole second to another.
 * Starting over always winds back, the second hand by one extra turn. Any other move goes the
 * short way round, so a tick past the top carries on instead of running backwards.
 */
export function handMove(hand: Hand, from: number, to: number): [start: number, end: number] {
  const start = degrees(hand, from);
  const end = degrees(hand, to);
  if (isRewind(from, to)) return [start + (hand === 'second' || start < end ? 360 : 0), end];
  return [start, start + ((end - start + 540) % 360) - 180];
}
