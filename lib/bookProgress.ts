// How far through a book each reading day got, worked out from the logged sessions alone.
import { addDays, daysBetween } from './dates';
import { percentOf } from './format';
import { chronological } from './trends';
import type { Book, Session } from './types';

/** Pages, from and to. */
export type Stretch = { from: number; to: number };

/**
 * The pages each of one book's sessions covered, by session id. An imported session may carry only
 * a page count: it follows on from wherever the session before it ended.
 */
export function placeSessions(sessions: Session[]): Map<string, Stretch> {
  const out = new Map<string, Stretch>();
  let last = 0;
  for (const s of chronological(sessions)) {
    const to = s.end_page ?? (s.start_page ?? last) + s.pages;
    out.set(s.id, { from: s.start_page ?? Math.max(0, to - s.pages), to });
    last = to;
  }
  return out;
}

/**
 * A book's timed sessions along its speed graph: `x` is how far through the book each one began, 0 to
 * 1, so one that starts on the first page sits at 0%. Without a page count the furthest page logged
 * stands in for the end, and percents would be wrong.
 */
export function speedPoints(book: Pick<Book, 'total_pages'>, sessions: Session[]): { session: Session; x: number }[] {
  const placed = placeSessions(sessions);
  const span = book.total_pages || Math.max(1, ...[...placed.values()].map((p) => p.to));
  return chronological(sessions)
    .filter((s) => s.pace)
    .map((session) => ({ session, x: Math.min(1, placed.get(session.id)!.from / span) }))
    .sort((a, b) => a.x - b.x);
}

export type ReadingDay = {
  date: string;
  /** Where the day sits along the graph, 0 to 1. The first is one day in from the left edge. */
  x: number;
  /** How far through the book the day ended, 0 to 1, and as the whole percent shown. */
  at: number;
  percent: number;
  /** Where the day began, as a whole percent. */
  fromPercent: number;
  pages: number;
  sessions: number;
};

/** Picks the line to the expected finish on a progress graph, where a date picks a day. */
export const FINISH = 'finish';

export type BookProgress = {
  /** The day before the first session, at 0%. The left edge. */
  start: string;
  end: string;
  /** Days from one edge to the other. */
  span: number;
  /** Days with a session, oldest first. A day without one is not here. */
  days: ReadingDay[];
  /** Set when the book was finished on a day with no session: there is no dot, only a mark at 100%. */
  finishedOn: { date: string; x: number } | null;
  /** The day a book still being read is expected to be done. The right edge when it is set. */
  expected: string | null;
};

/**
 * One entry per day read. The graph runs from the day before the first session to the finish date of a
 * book that is read, to the `expected` finish of one still being read, or to today when there is none.
 * null when there is nothing to place: no sessions, or no page count to take a percent of.
 */
export function bookProgress(book: Pick<Book, 'total_pages' | 'shelf' | 'finished'>, sessions: Session[], today: string, expected: string | null = null): BookProgress | null {
  const total = book.total_pages;
  if (!sessions.length || !(total > 0)) return null;
  const placed = placeSessions(sessions);
  const byDay = new Map<string, Session[]>();
  for (const s of chronological(sessions)) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]);
  const dates = [...byDay.keys()];
  const start = addDays(dates[0], -1);
  const last = dates[dates.length - 1];
  const read = book.shelf === 'read';
  // A finish date from before the first session belongs to an earlier read, not to this graph.
  const finished = read && book.finished >= dates[0] ? book.finished : '';
  const due = book.shelf === 'current' && expected && expected > last ? expected : null;
  const until = finished || due || (read ? last : today);
  const end = until > last ? until : last;
  const span = daysBetween(start, end);
  const X = (day: string) => daysBetween(start, day) / span;
  const days = dates.map((date): ReadingDay => {
    const list = byDay.get(date)!;
    const stretches = list.map((s) => placed.get(s.id)!);
    // Marked as read that day: the book was done, whatever page the last session stopped on.
    const page = date === finished ? total : Math.max(...stretches.map((s) => s.to));
    return {
      date,
      x: X(date),
      at: Math.min(1, page / total),
      percent: percentOf(page, total),
      fromPercent: percentOf(Math.min(...stretches.map((s) => s.from)), total),
      pages: list.reduce((n, s) => n + s.pages, 0),
      sessions: list.length,
    };
  });
  return { start, end, span, days, finishedOn: finished && !byDay.has(finished) ? { date: finished, x: X(finished) } : null, expected: due };
}
