// Sessions that look mislogged: measured against the reader's own usual, plus a few limits
// no one reads past. Simple on purpose. Nothing is changed here, only flagged for a look.
import { clock, duration, paceText, paceWithUnit } from './format';
import type { Session } from './types';

export type FlagKind = 'pace' | 'lap' | 'length' | 'pages';
export type Flag = { session: Session; kind: FlagKind; reason: string; /** The number that makes it odd, short enough to show large. */ metric: string };

/** Faster than this is not reading (10 pages a minute). */
const FASTEST = 6;
const LONGEST = 5 * 3600;
/** Your usual needs this many timed sessions before it can call anything unusual. */
const ENOUGH = 5;

const median = (xs: number[]) => {
  const v = [...xs].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

export function outliers(sessions: Session[], kept: string[] = []): Flag[] {
  const ok = new Set(kept);
  const timed = sessions.filter((s) => s.seconds && s.pages > 0);
  const usualPace = timed.length >= ENOUGH ? median(timed.map((s) => s.seconds! / s.pages)) : null;
  const usualPages = sessions.length >= ENOUGH ? median(sessions.map((s) => s.pages)) : 0;
  const out: Flag[] = [];
  for (const s of sessions) {
    if (ok.has(s.id)) continue;
    const flag = check(s, usualPace, usualPages);
    if (flag) out.push({ session: s, ...flag });
  }
  return out;
}

/** The most telling reason a session looks off, or null. */
function check(s: Session, usualPace: number | null, usualPages: number): Omit<Flag, 'session'> | null {
  const pace = s.seconds && s.pages > 0 ? s.seconds / s.pages : null;
  if (pace !== null && pace < FASTEST) return { kind: 'pace', metric: paceWithUnit(pace), reason: `${paceText(pace)} seconds a page is faster than anyone reads. Is the page range or the time wrong?` };
  const lap = (s.splits ?? []).find((x) => x.pages >= 3 && x.seconds / x.pages < FASTEST);
  if (lap) return { kind: 'lap', metric: `${lap.pages} pages in ${clock(lap.seconds)}`, reason: `A lap of ${lap.pages} pages in ${clock(lap.seconds)}. Was Lap tapped twice?` };
  if (s.seconds && s.seconds > LONGEST) return { kind: 'length', metric: duration(s.seconds), reason: `${duration(s.seconds)} on the clock. Was the timer left running?` };
  if (s.pages > Math.max(250, usualPages * 6)) return { kind: 'pages', metric: `${s.pages} pages`, reason: `${s.pages} pages in one sitting. Is there a typo in the page range?` };
  if (pace !== null && usualPace) {
    if (usualPace / pace >= 2.5) return { kind: 'pace', metric: `${Math.round(usualPace / pace)}x faster`, reason: `${Math.round(usualPace / pace)} times faster than your usual pace. Is the page range or the time wrong?` };
    if (pace / usualPace >= 3) return { kind: 'pace', metric: `${Math.round(pace / usualPace)}x slower`, reason: `${Math.round(pace / usualPace)} times slower than your usual pace. Did the timer run on after you stopped reading?` };
  }
  return null;
}
