// How far through a book each reading day got, worked out from the logged sessions alone.
import { daysBetween } from './dates';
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

/** Touching or overlapping stretches joined, in page order. */
export function joined(list: Stretch[]): Stretch[] {
  const out: Stretch[] = [];
  for (const s of [...list].sort((a, b) => a.from - b.from)) {
    const prev = out[out.length - 1];
    if (prev && s.from <= prev.to) prev.to = Math.max(prev.to, s.to);
    else if (s.to > s.from) out.push({ ...s });
  }
  return out;
}

/** What is left of `list` once `gone` is taken out. Both must be joined. */
function without(list: Stretch[], gone: Stretch[]): Stretch[] {
  return gone.reduce(
    (left, g) => left.flatMap((s) => (g.to <= s.from || g.from >= s.to ? [s] : [{ from: s.from, to: Math.min(s.to, g.from) }, { from: Math.max(s.from, g.to), to: s.to }].filter((x) => x.to > x.from))),
    list,
  );
}

export type ReadingDay = {
  date: string;
  /** Where the day sits between the first and last date, 0 to 1. */
  x: number;
  /** How far through the book the day ended, 0 to 1, and as the whole percent shown. */
  at: number;
  percent: number;
  /** Where the day began, as a whole percent. */
  fromPercent: number;
  pages: number;
  sessions: number;
  /** Everything read that day, as shares of the book. */
  read: Stretch[];
  /** The part of it no earlier day had covered. These never overlap from day to day. */
  fresh: Stretch[];
};

export type BookProgress = {
  start: string;
  end: string;
  /** Days with a session, oldest first. A day without one is not here. */
  days: ReadingDay[];
  /** Whole percent of the book the sessions cover, each page counted once. */
  covered: number;
  /** Set when the book was finished on a day with no session: there is no dot, only a mark at 100%. */
  finishedOn: { date: string; x: number } | null;
};

/**
 * One entry per day read, from the first session to today, or to the finish date of a book that is
 * read. null when there is nothing to place: no sessions, or no page count to take a percent of.
 */
export function bookProgress(book: Pick<Book, 'total_pages' | 'shelf' | 'finished'>, sessions: Session[], today: string): BookProgress | null {
  const total = book.total_pages;
  if (!sessions.length || !(total > 0)) return null;
  const placed = placeSessions(sessions);
  const byDay = new Map<string, Session[]>();
  for (const s of chronological(sessions)) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s]);
  const dates = [...byDay.keys()];
  const start = dates[0];
  const last = dates[dates.length - 1];
  const read = book.shelf === 'read';
  // A finish date from before the first session belongs to an earlier read, not to this graph.
  const finished = read && book.finished >= start ? book.finished : '';
  const until = finished || (read ? last : today);
  const end = until > last ? until : last;
  const span = daysBetween(start, end);
  const X = (day: string) => (span ? daysBetween(start, day) / span : 0.5);
  const share = (page: number) => Math.min(1, page / total);

  let seen: Stretch[] = [];
  const days = dates.map((date): ReadingDay => {
    const list = byDay.get(date)!;
    const stretches = list.map((s) => placed.get(s.id)!);
    const read = joined(stretches.map((s) => ({ from: share(s.from), to: share(s.to) })));
    const fresh = without(read, seen);
    seen = joined([...seen, ...read]);
    // Marked as read that day: the book was done, whatever page the last session stopped on.
    const page = date === finished ? total : Math.max(...stretches.map((s) => s.to));
    return {
      date,
      x: X(date),
      at: share(page),
      percent: percentOf(page, total),
      fromPercent: percentOf(Math.min(...stretches.map((s) => s.from)), total),
      pages: list.reduce((n, s) => n + s.pages, 0),
      sessions: list.length,
      read,
      fresh,
    };
  });
  const covered = Math.min(100, Math.floor(seen.reduce((n, s) => n + (s.to - s.from), 0) * 100 + 1e-6));
  return { start, end, days, covered, finishedOn: finished && !byDay.has(finished) ? { date: finished, x: X(finished) } : null };
}
