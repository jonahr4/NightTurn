// Words for the Speed view that say exactly what is being compared, and the detail behind
// one tapped session.
import { shortDate } from './dates';
import { averagePace, isTimed } from './stats';
import type { BookTrend, thenNow } from './trends';
import type { Session } from './types';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** "two" for 2, digits past ten. Zero and negatives stay digits. */
export const countWord = (n: number) => (n >= 1 && n <= 10 && Number.isInteger(n) ? WORDS[n] : String(n));

/** "Your last two sessions are 18% faster than your first two". */
export function thenNowTitle({ k, change }: { k: number; change: number }): string {
  const last = k === 1 ? 'Your last session is' : `Your last ${countWord(k)} sessions are`;
  const first = k === 1 ? 'your first' : `your first ${countWord(k)}`;
  if (Math.abs(change) < 2) return `${last} level with ${first}`;
  return `${last} ${Math.round(Math.abs(change))}% ${change > 0 ? 'faster' : 'slower'} than ${first}`;
}

/** "Dune and Piranesi", "A, B and C". */
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const span = (a: string, b: string) => (a === b ? shortDate(a) : `${shortDate(a)} to ${shortDate(b)}`);

/**
 * Exactly which sessions the headline compares: their dates and books. When the two sides come
 * from different books it says the books themselves may be part of the change.
 */
export function comparedLine(t: NonNullable<ReturnType<typeof thenNow>>, title: (id: string) => string): string {
  const side = (label: string, from: string, to: string, ids: string[]) => {
    const names = andList(ids.map(title).filter(Boolean));
    return `${label}: ${span(from, to)}${t.sameBooks || !names ? '' : `, ${names}`}.`;
  };
  const w = t.k === 1 ? '' : ` ${countWord(t.k)}`;
  const first = side(`First${w}`, t.thenDay, t.thenEnd, t.thenBooks);
  const last = side(`Last${w}`, t.nowStart, t.nowDay, t.nowBooks);
  const one = t.sameBooks && t.thenBooks.length === 1 ? title(t.thenBooks[0]) : '';
  const tail = t.sameBooks ? (one ? ` All in ${one}.` : '') : ' Some books read faster than others, so part of this may be the books.';
  return `${first} ${last}${tail}`;
}

/** "6-week" for a break worth mentioning (two weeks or more), "2-month" past 59 days. */
export function breakWords(days: number): string | null {
  if (days < 14) return null;
  return days < 60 ? `${Math.round(days / 7)}-week` : `${Math.round(days / 30)}-month`;
}

/** "21% faster as Red Rising went on". */
export function bookTrendTitle(t: BookTrend, title: string): string {
  if (t.change === null) return `One session into ${title}`;
  if (Math.abs(t.change) < 2) return `Holding steady through ${title}`;
  return `${Math.round(Math.abs(t.change))}% ${t.change > 0 ? 'faster' : 'slower'} as ${title} went on`;
}

/** Which of the book's sessions the title compares, any long break, and early days. */
export function bookTrendNote(t: BookTrend): string {
  const chart = 'Pages a minute, by how far in you were.';
  if (!t.k) return chart;
  const which = t.k === 1 ? 'Your last session in this book against your first' : `Your last ${countWord(t.k)} sessions in this book against your first ${countWord(t.k)}`;
  const gap = breakWords(t.longestBreak);
  return `${which}${gap ? `, with a ${gap} break along the way` : ''}.${t.k < 3 ? ' Early days, so expect this to move.' : ''} ${chart}`;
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
