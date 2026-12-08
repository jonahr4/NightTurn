// Core reading statistics. Pure functions, ported from the web app's core.js.
import { addDays, dayOf, daysBetween } from './dates';
import type { Book, Library, Session, Split } from './types';

const timed = (l: Pick<Session, 'seconds' | 'pages'>) => (l.seconds ?? 0) > 0 && l.pages > 0;
export const isTimed = timed;

/** All-time seconds per page across every timed session, or null. */
export function averagePace(sessions: Session[]): number | null {
  let s = 0;
  let p = 0;
  for (const l of sessions)
    if (timed(l)) {
      s += l.seconds!;
      p += l.pages;
    }
  return p ? s / p : null;
}

export function totals(sessions: Session[]) {
  let pages = 0;
  let seconds = 0;
  for (const l of sessions) {
    pages += l.pages || 0;
    seconds += l.seconds || 0;
  }
  return { pages, seconds, sessions: sessions.length };
}

export function streaks(sessions: Session[], today = dayOf()) {
  const days = [...new Set(sessions.map((l) => l.date))].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  const set = new Set(days);
  const readToday = set.has(today);
  let cursor = readToday ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, longest, readToday, days: set };
}

export type Record_ = { value: number; lap: Session };
export function records(sessions: Session[]): { fastest: Record_ | null; best: Record_ | null } {
  let fastest: Record_ | null = null;
  let best: Record_ | null = null;
  for (const l of sessions) {
    if (!timed(l)) continue;
    const long: Split[] = (l.splits || []).filter((s) => s.pages >= 10);
    // Prefer real lap splits; otherwise the whole session counts as one lap.
    const candidates: Split[] = long.length ? long : l.pages >= 10 ? [{ pages: l.pages, seconds: l.seconds! }] : [];
    for (const c of candidates) {
      const ten = (c.seconds / c.pages) * 10;
      if (!fastest || ten < fastest.value) fastest = { value: ten, lap: l };
    }
    // Under 5 pages is too short a sample to call a pace record.
    if (l.pages >= 5) {
      const pace = l.seconds! / l.pages;
      if (!best || pace < best.value) best = { value: pace, lap: l };
    }
  }
  return { fastest, best };
}

export const dayTotals = (sessions: Session[], day = dayOf()) => totals(sessions.filter((l) => l.date === day));

export function targetPlan(book: Book, today = dayOf()) {
  if (!book.target_date || !book.total_pages) return null;
  const left = Math.max(0, book.total_pages - book.current_page);
  const days = daysBetween(today, book.target_date) + 1; // today and the target day both count
  return { left, days, perDay: days > 0 ? Math.ceil(left / days) : null, overdue: days <= 0 };
}

/** Current-shelf books, most recently read (or added) first. */
export function currentBooks(lib: Pick<Library, 'books' | 'sessions'>): Book[] {
  const last = (b: Book) => lib.sessions.reduce((m, l) => (l.book_id === b.id && l.at > m ? l.at : m), '');
  return lib.books
    .filter((b) => b.shelf === 'current')
    .map((b) => [b, last(b) || b.added || ''] as const)
    .sort((a, b) => b[1].localeCompare(a[1]))
    .map(([b]) => b);
}

/**
 * Turn a finished timer into a session. `laps` are the recorded splits ({pages, ms}),
 * `tailMs` is the unfinished lap. Time after the last lap with no pages read is dropped.
 */
export function buildSession({ startPage, endPage, laps, tailMs }: { startPage: number; endPage: number; laps: { pages: number; ms: number }[]; tailMs: number }) {
  const pages = endPage - startPage;
  const lapped = laps.reduce((n, l) => n + l.pages, 0);
  const lapSecs: Split[] = laps.map((l) => ({ pages: l.pages, seconds: Math.max(1, Math.round(l.ms / 1000)) }));
  const lapTotal = lapSecs.reduce((n, l) => n + l.seconds, 0);
  const tail = Math.round(tailMs / 1000);
  const rest = pages - lapped;
  if (laps.length && rest === 0) return { pages, seconds: lapTotal, splits: lapSecs as Split[] | null };
  if (laps.length && rest > 0 && tail > 0) return { pages, seconds: lapTotal + tail, splits: [...lapSecs, { pages: rest, seconds: tail }] as Split[] | null };
  // The stopping page disagrees with the laps: keep the time, drop the splits.
  return { pages, seconds: Math.max(1, lapTotal + tail), splits: null as Split[] | null };
}
