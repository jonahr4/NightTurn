// The 3, 2, 1 before a timer starts: when each count lands, how full the ring is, and what is felt.
// The drawing is components/Countdown.
import { haptic } from './haptics';

export const COUNTS = [3, 2, 1] as const;
export type Count = (typeof COUNTS)[number];
/** Each count lasts a little over a second: 15% slower than a straight 3, 2, 1. */
export const COUNT_MS = 1150;
/** Let the timer screen finish coming up before 3, so the first second is seen in full. */
export const WAIT_MS = 900;
/** A second tap this soon is still the tap that pressed Start, not a wish to skip. */
export const SKIP_AFTER_MS = 350;

/** How much of the ring is filled by the end of a count: a third after 3, two thirds after 2, all of it after 1. */
export const ringFill = (count: Count) => (COUNTS.length + 1 - count) / COUNTS.length;

/**
 * Count down, one tap felt on each count and a firmer one on the last. `onDone` runs once, when the
 * last count has had its second or as soon as it is skipped; never after `cancel`.
 */
export function startCountdown({ onCount, onDone }: { onCount: (count: Count) => void; onDone: () => void }) {
  const began = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;
  const cancel = () => {
    over = true;
    clearTimeout(timer);
  };
  const finish = () => {
    if (over) return;
    cancel();
    onDone();
  };
  const show = (i: number) => {
    if (i === COUNTS.length) return finish();
    const count = COUNTS[i];
    if (count === 1) haptic.lap();
    else haptic.tap();
    timer = setTimeout(() => show(i + 1), COUNT_MS);
    onCount(count);
  };
  show(0);
  return {
    cancel,
    /** Start now, whatever the count. */
    finish,
    /** Start now because the reader tapped. */
    skip: () => {
      if (Date.now() - began >= SKIP_AFTER_MS) finish();
    },
  };
}
