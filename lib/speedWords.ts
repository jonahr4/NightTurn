// Words for the Speed view that say exactly what is being compared, and the detail behind
// one tapped session.
import { shortDate } from './dates';
import { averagePace, isTimed } from './stats';
import type { thenNow } from './trends';
import type { Session } from './types';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "two" for 2, digits past ten. Zero and negatives stay digits. */
export const countWord = (n: number) => (n >= 1 && n <= 10 && Number.isInteger(n) ? WORDS[n] : String(n));

/** "Your last two sessions are 18% faster than your first two", or "... in Red Rising" when given the book. */
export function thenNowTitle({ k, change }: { k: number; change: number }, book = ''): string {
  const last = k === 1 ? 'Your last session is' : `Your last ${countWord(k)} sessions are`;
  const first = k === 1 ? 'your first' : `your first ${countWord(k)}`;
  const where = book ? ` in ${book}` : '';
  if (Math.abs(change) < 2) return `${last} level with ${first}${where}`;
  return `${last} ${Math.round(Math.abs(change))}% ${change > 0 ? 'faster' : 'slower'} than ${first}${where}`;
}

const span = (a: string, b: string) => (a === b ? shortDate(a) : `${shortDate(a)} to ${shortDate(b)}`);

/** "6-week" for a break worth mentioning (two weeks or more), "2-month" past 59 days. */
export function breakWords(days: number): string | null {
  if (days < 14) return null;
  return days < 60 ? `${Math.round(days / 7)}-week` : `${Math.round(days / 30)}-month`;
}

/** Exactly which of the book's sessions the headline compares, and a long break between any of them. */
export function comparedLine(t: NonNullable<ReturnType<typeof thenNow>>): string {
  const w = t.k === 1 ? '' : ` ${countWord(t.k)}`;
  const gap = breakWords(t.longestBreak);
  return `First${w}: ${span(t.thenDay, t.thenEnd)}. Last${w}: ${span(t.nowStart, t.nowDay)}.${gap ? ` A ${gap} break in between.` : ''}`;
}

/** "20% faster than last time", for a reread; "" when the change is not clean to state. */
export function rereadNote(t: NonNullable<ReturnType<typeof thenNow>>): string {
  const r = t.reread;
  if (!r) return '';
  const so = r.done ? '' : ' so far';
  if (Math.abs(r.change) < 2) return `About the same pace as last time${so}`;
  return `${Math.round(Math.abs(r.change))}% ${r.change > 0 ? 'faster' : 'slower'} than last time${so}`;
}

export type SessionDetail = {
  /** Percent faster (positive) or slower than the all-time usual pace; null with nothing to compare. */
  vsUsual: number | null;
  /** 1 is the fastest timed session. */
  rank: number;
  of: number;
  laps: number;
  /** Fastest lap in seconds, from the session's own splits. */
  bestLap: number | null;
};

export function sessionDetail(s: Session, sessions: Session[]): SessionDetail | null {
  if (!isTimed(s)) return null;
  const timed = sessions.filter(isTimed);
  const pace = s.seconds! / s.pages;
  const usual = averagePace(sessions);
  const splits = s.splits ?? [];
  return {
    vsUsual: timed.length > 1 && usual ? (usual / pace - 1) * 100 : null,
    rank: 1 + timed.filter((x) => x.seconds! / x.pages < pace).length,
    of: timed.length,
    laps: splits.length,
    bestLap: splits.length ? Math.min(...splits.map((x) => x.seconds)) : null,
  };
}

/** 1st, 2nd, 3rd, 4th, 11th, 21st. */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}
