// The lap timer as plain data. All time comes from timestamps, so the app can be
// backgrounded, locked or killed and the clock is still right.
import { buildSession, records } from './stats';
import { percentPages, type Session } from './types';

export const MIN_LAP_MS = 3000; // a second tap this soon is a fumble, not a lap
export const NUDGE_MS = 15_000; // one tap of the buttons beside the clock

export type Live = {
  sessionId: string;
  bookId: string;
  startPage: number;
  lapPages: number;
  /** Set while laps are a percent of the book. null, or a book with no page count, means laps of `lapPages`. */
  lapPercent: number | null;
  startedAt: number;
  /** null while paused. */
  runningSince: number | null;
  /** Time on the current lap from before the last resume. */
  accumMs: number;
  /** `percent` marks a lap read in percent, so it keeps reading that way after a switch. */
  splits: { pages: number; ms: number; percent?: true }[];
  /** Seconds per page to beat, fixed for the whole sitting. */
  par: number | null;
  savedAt: number;
};

export const startLive = (x: Pick<Live, 'sessionId' | 'bookId' | 'startPage' | 'lapPages' | 'par'> & { lapPercent?: number | null }, now: number): Live => ({
  ...x,
  lapPercent: x.lapPercent ?? null,
  startedAt: now,
  runningSince: now,
  accumMs: 0,
  splits: [],
  savedAt: now,
});

export const lapMs = (l: Live, now: number) => l.accumMs + (l.runningSince ? Math.max(0, now - l.runningSince) : 0);
export const lappedPages = (l: Live) => l.splits.reduce((n, s) => n + s.pages, 0);
export const lappedMs = (l: Live) => l.splits.reduce((n, s) => n + s.ms, 0);
export const sessionMs = (l: Live, now: number) => lappedMs(l) + lapMs(l, now);
export const currentPage = (l: Live) => l.startPage + lappedPages(l);

/**
 * Seconds a page so far tonight, from finished laps only. The running lap has no pages
 * read yet as far as the timer knows, so it never counts. null before the first lap.
 */
export const livePace = (l: Live) => {
  const pages = lappedPages(l);
  return pages > 0 ? lappedMs(l) / 1000 / pages : null;
};

export const inPercent = (l: Live, totalPages: number) => l.lapPercent !== null && totalPages > 0;
/** Pages in a full lap. */
export const lapSize = (l: Live, totalPages: number) => (l.lapPercent !== null && totalPages > 0 ? percentPages(l.lapPercent, totalPages) : l.lapPages);

/** Pages in the lap now running; the last lap of a book may be short. */
export const lapTarget = (l: Live, totalPages: number) => (totalPages ? Math.max(0, Math.min(lapSize(l, totalPages), totalPages - currentPage(l))) : l.lapPages);

export const pause = (l: Live, now: number): Live => (l.runningSince ? { ...l, accumMs: lapMs(l, now), runningSince: null, savedAt: now } : l);
export const resume = (l: Live, now: number): Live => (l.runningSince ? l : { ...l, runningSince: now, savedAt: now });

/** Writing a note is not reading: hold the clock while the note sheet is open. */
export const holdForNote = (l: Live, now: number) => ({ live: pause(l, now), held: !!l.runningSince });
/** Pick up again after the note, only if the note was what paused it. */
export const releaseAfterNote = (l: Live, held: boolean, now: number): Live => (held && !l.runningSince ? resume(l, now) : l);

export type Verdict = {
  n: number;
  pages: number;
  seconds: number;
  /** Seconds against the pace to beat; negative is faster. */
  delta: number | null;
  bestTonight: boolean;
  /** Fastest 10 pages ever. */
  record: boolean;
};

export function lap(l: Live, totalPages: number, history: Session[], now: number): { live: Live; verdict: Verdict } | null {
  const pages = lapTarget(l, totalPages);
  const ms = lapMs(l, now);
  if (!l.runningSince || !pages || ms < MIN_LAP_MS) return null;
  const live: Live = { ...l, splits: [...l.splits, inPercent(l, totalPages) ? { pages, ms, percent: true } : { pages, ms }], accumMs: 0, runningSince: now, savedAt: now };
  const seconds = ms / 1000;
  const bestTonight = l.splits.length > 0 && l.splits.every((s) => ms / pages < s.ms / s.pages);
  const fastest = records(history).fastest;
  const record = pages >= 10 && !!fastest && (seconds / pages) * 10 < fastest.value && l.splits.every((s) => s.pages < 10 || ms / pages < s.ms / s.pages);
  return { live, verdict: { n: live.splits.length, pages, seconds, delta: l.par ? seconds - l.par * pages : null, bestTonight, record } };
}

/** An accidental tap: fold the last lap back into the running one. */
export function undoLap(l: Live, now: number): Live {
  const last = l.splits[l.splits.length - 1];
  return last ? { ...l, splits: l.splits.slice(0, -1), accumMs: l.accumMs + last.ms, savedAt: now } : l;
}

/** For dozing off: throw away the running lap's time and start it over. */
export const restartLap = (l: Live, now: number): Live => ({ ...l, accumMs: 0, runningSince: l.runningSince ? now : null, savedAt: now });

/**
 * Correct the running lap's clock by hand: ms is added to its time, or taken off when negative,
 * never below zero. Recorded laps, pages and pause state stay as they are.
 */
export const nudgeLap = (l: Live, ms: number, now: number): Live => ({ ...l, accumMs: Math.max(0, lapMs(l, now) + ms), runningSince: l.runningSince ? now : null, savedAt: now });

/** What would be logged if the session stopped at endPage. */
export const preview = (l: Live, endPage: number, now: number) => buildSession({ startPage: l.startPage, endPage, laps: l.splits, tailMs: lapMs(l, now) });

/** Likely stopping pages, offered as one-tap choices. */
export function stopSuggestions(l: Live, totalPages: number, now: number) {
  const lapped = currentPage(l);
  const target = lapTarget(l, totalPages);
  const out: { page: number; label: string }[] = [];
  if (l.splits.length) out.push({ page: lapped, label: 'Where your last lap ended' });
  if (target) {
    const next = lapped + target;
    const guess = l.par ? Math.min(next, lapped + Math.round(lapMs(l, now) / 1000 / l.par)) : 0;
    if (guess > lapped && guess < next) out.push({ page: guess, label: 'About here, going by your pace' });
    out.push({ page: next, label: 'The end of this lap' });
  }
  // In page order, so the list reads like the book.
  return out.sort((a, b) => a.page - b.page);
}
