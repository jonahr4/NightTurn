// The long view: habit, speed and volume over time.
import { matchingNight, type Benchmark } from './benchmark';
import { addDays, dayOf, daysBetween, weekStart } from './dates';
import { percentOf } from './format';
import { typicalLength } from './goals';
import { isTimed, totals } from './stats';
import type { Library, Session } from './types';

/** Nothing is compared with until the reader sets a past year in Settings; last year is the suggestion. */
const unset = () => ({ year: Number(dayOf().slice(0, 4)) - 1, books: 0 });
/** The benchmark in force. Switched off or never set, it has no books, which every comparison already treats as "no comparison". */
export const benchmarkOf = (lib: Pick<Library, 'settings'>) => {
  const saved = lib.settings.benchmark;
  return saved ? { year: saved.year, books: saved.off ? 0 : saved.books } : unset();
};
/** The comparison to draw, or null when it is switched off or has no books. */
export const activeBenchmark = (lib: Pick<Library, 'settings'>): Benchmark | null => {
  const m = benchmarkOf(lib);
  return m.books > 0 ? m : null;
};
/** True when there is no comparison: never set, or switched off in Settings. */
export const benchmarkOff = (lib: Pick<Library, 'settings'>) => !lib.settings.benchmark || !!lib.settings.benchmark.off;
/** The saved figures, even while the comparison is off. */
export const benchmarkFigures = (lib: Pick<Library, 'settings'>) => {
  const saved = lib.settings.benchmark;
  return saved ? { year: saved.year, books: saved.books } : unset();
};

export const secondsPerPage = (sessions: Session[]) => {
  const t = totals(sessions.filter(isTimed));
  return t.pages ? t.seconds / t.pages : null;
};
/** How much faster (positive) or slower pace b is than pace a, as a change in pages per minute. */
export const speedChange = (a: number | null, b: number | null) => (a && b ? (a / b - 1) * 100 : null);

export const firstDay = (sessions: Session[]) => sessions.reduce((m, l) => (!m || l.date < m ? l.date : m), '');

const monthShift = (key: string, n: number) => {
  const i = Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1 + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`;
};
export const shiftMonth = monthShift;

/** The last `n` calendar months. Months before the first session are marked untracked, not zero. */
export function monthly(sessions: Session[], today = dayOf(), n = 6) {
  const first = firstDay(sessions).slice(0, 7);
  return Array.from({ length: n }, (_, i) => {
    const key = monthShift(today.slice(0, 7), i - n + 1);
    const mine = sessions.filter((l) => l.date.startsWith(key));
    return {
      key,
      pages: totals(mine).pages,
      nights: new Set(mine.map((l) => l.date)).size,
      sessions: mine.length,
      pace: secondsPerPage(mine),
      tracked: !!first && key >= first,
      current: key === today.slice(0, 7),
    };
  });
}

/** Nights read in each of the last `n` weeks (Sunday to Saturday). */
export function weekly(sessions: Session[], today = dayOf(), n = 12) {
  const first = firstDay(sessions);
  const days = new Set(sessions.map((l) => l.date));
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(weekStart(today), (i - n + 1) * 7);
    let nights = 0;
    for (let d = 0; d < 7; d++) if (days.has(addDays(start, d))) nights++;
    return { start, nights, tracked: !!first && start >= weekStart(first), current: i === n - 1 };
  });
}

/** Weeks in a row with at least one night. A week still in progress can't break it. */
export function weekStreak(sessions: Session[], today = dayOf()) {
  const weeks = new Set(sessions.map((l) => weekStart(l.date)));
  let cursor = weekStart(today);
  if (!weeks.has(cursor)) cursor = addDays(cursor, -7);
  let current = 0;
  while (weeks.has(cursor)) {
    current++;
    cursor = addDays(cursor, -7);
  }
  return current;
}

/** Nights out of the last 30, or out of the days since tracking began if fewer. */
export function frequency(sessions: Session[], today = dayOf()) {
  const first = firstDay(sessions);
  if (!first) return { nights: 0, span: 0 };
  const span = Math.min(30, Math.max(1, daysBetween(first, today) + 1));
  const from = addDays(today, 1 - span);
  return { nights: new Set(sessions.filter((l) => l.date >= from && l.date <= today).map((l) => l.date)).size, span };
}

/** Oldest first by the day read; sessions on the same day in the order they were logged. A copy. */
export const chronological = (sessions: Session[]) =>
  [...sessions].sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at) || a.id.localeCompare(b.id));

/**
 * One book's own timed sessions, earliest against latest, never overlapping: k is half the
 * book's timed sessions, rounded down, capped at five. With an odd count the middle one sits
 * out. Each side's pace is its total seconds over its total pages. Other books never mix in:
 * pages differ in density from book to book, so a pace only means something against the same
 * book. null until the book has two timed sessions. A long break or a reread stays in the
 * comparison; `longestBreak` and `reread` let the words mention them.
 */
export function thenNow(sessions: Session[], bookId: string, totalPages = 0) {
  const all = chronological(sessions.filter((l) => l.book_id === bookId));
  const list = all.filter(isTimed);
  const k = Math.min(5, Math.floor(list.length / 2));
  if (!k) return null;
  const early = list.slice(0, k);
  const late = list.slice(-k);
  const then = secondsPerPage(early)!;
  const now = secondsPerPage(late)!;
  return {
    k,
    then,
    now,
    change: speedChange(then, now),
    early,
    late,
    thenDay: early[0].date,
    thenEnd: early[k - 1].date,
    nowStart: late[0].date,
    nowDay: late[k - 1].date,
    /** The most days between two sessions of this book in a row, timed or not. */
    longestBreak: longestGap(all),
    reread: rereadChange(all, totalPages),
  };
}

/** The most days between two sessions in a row (oldest first). */
function longestGap(all: Session[]) {
  let gap = 0;
  for (let i = 1; i < all.length; i++) gap = Math.max(gap, daysBetween(all[i - 1].date, all[i].date));
  return gap;
}

/**
 * One book's sessions split into reads. A new read starts when a session begins near the front
 * (within the first quarter) after an earlier one reached the last page. Without the page
 * count, or without start and end pages on the sessions, there is no way to tell, so it is one read.
 */
export function reads(all: Session[], totalPages: number): Session[][] {
  const out: Session[][] = [];
  let reached = false;
  for (const l of all) {
    const again = reached && totalPages > 0 && l.start_page !== null && l.start_page <= totalPages / 4;
    if (!out.length || again) {
      out.push([]);
      reached = false;
    }
    out[out.length - 1].push(l);
    if (totalPages > 0 && (l.end_page ?? 0) >= totalPages) reached = true;
  }
  return out;
}

/**
 * This read's pace against the read before it, as percent faster (positive) or slower. null,
 * never a guess, unless it is a reread, this read has a timed session, and the earlier read has
 * timed sessions covering at least half the book.
 */
function rereadChange(all: Session[], totalPages: number): { change: number; done: boolean } | null {
  const rs = reads(all, totalPages);
  if (rs.length < 2) return null;
  const prev = rs[rs.length - 2].filter(isTimed);
  const cur = rs[rs.length - 1];
  const mine = cur.filter(isTimed);
  if (!mine.length || prev.reduce((n, l) => n + l.pages, 0) < totalPages / 2) return null;
  const change = speedChange(secondsPerPage(prev), secondsPerPage(mine));
  if (change === null) return null;
  return { change, done: cur.some((l) => (l.end_page ?? 0) >= totalPages) };
}

/** Every time the best average pace was beaten, oldest first (sessions of 5+ pages, as in records). */
export function bestProgression(sessions: Session[]) {
  const out: { lap: Session; pace: number }[] = [];
  for (const l of sessions) {
    if (!isTimed(l) || l.pages < 5) continue;
    const pace = l.seconds! / l.pages;
    if (!out.length || pace < out[out.length - 1].pace) out.push({ lap: l, pace });
  }
  return out;
}

export function bookPaces(lib: Library) {
  // One pass over the sessions, not one per book: thousands of books times years of nights.
  const per = new Map<string, { sessions: number; pages: number; seconds: number }>();
  for (const l of lib.sessions) {
    if (!isTimed(l)) continue;
    const t = per.get(l.book_id) ?? { sessions: 0, pages: 0, seconds: 0 };
    t.sessions++;
    t.pages += l.pages || 0;
    t.seconds += l.seconds || 0;
    per.set(l.book_id, t);
  }
  return lib.books
    .map((book) => {
      const t = per.get(book.id);
      return { book, sessions: t?.sessions ?? 0, pace: (t?.pages ? t.seconds / t.pages : null)! };
    })
    .filter((r) => r.pace)
    .sort((a, b) => a.pace - b.pace);
}

const finishedIn = (lib: Library, year: string | number) => lib.books.filter((b) => b.shelf === 'read' && b.finished.startsWith(String(year)));

/** Years there is something true to say about: finishes on record, this year, and the benchmark. */
export function booksByYear(lib: Library, today = dayOf()) {
  const mark = activeBenchmark(lib);
  const now = today.slice(0, 4);
  const set = new Set([now, ...lib.books.filter((b) => b.shelf === 'read' && b.finished).map((b) => b.finished.slice(0, 4))]);
  if (mark) set.add(String(mark.year));
  return [...set].sort().map((year) => {
    const logged = finishedIn(lib, year).length;
    // The stated figure for the benchmark year stands unless the shelves show more.
    const told = !!mark && year === String(mark.year) && mark.books > logged;
    return { year, books: told ? mark!.books : logged, told, current: year === now };
  });
}

export function booksByMonth(lib: Library, year: string) {
  const done = finishedIn(lib, year);
  return Array.from({ length: 12 }, (_, i) => done.filter((b) => Number(b.finished.slice(5, 7)) === i + 1).length);
}

/** This year's shelf, and against the benchmark year if the reader set one. */
export function comeback(lib: Library, today = dayOf()) {
  const year = today.slice(0, 4);
  const mark = activeBenchmark(lib);
  const finished = finishedIn(lib, year).sort((a, b) => a.finished.localeCompare(b.finished));
  const reading = lib.books
    .filter((b) => b.shelf === 'current' && b.total_pages)
    .map((book) => ({ book, percent: percentOf(book.current_page, book.total_pages) }))
    .sort((a, b) => b.percent - a.percent);
  const length = typicalLength(lib);
  const pace = secondsPerPage(lib.sessions);
  const matching = matchingNight(mark, length, pace);
  const since = addDays(today, -364);
  return {
    year,
    mark,
    finished,
    reading,
    length,
    /** Pages a night that would match the benchmark year; 0 without one. */
    pagesNight: matching?.pages ?? 0,
    minutesNight: matching?.minutes ?? null,
    last12: lib.books.filter((b) => b.shelf === 'read' && b.finished >= since && b.finished <= today).length,
    undated: lib.books.filter((b) => b.shelf === 'read' && !b.finished).length,
  };
}

// Badge ladders. Within reach (insights.milestones) aims at these same marks, so every mark it shows is a real badge.
export const PAGE_MARKS = [50, 100, 250, 500, 1000, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 50000];
export const HOUR_MARKS = [1, 5, 10, 24, 50, 100, 200, 500];
export const STREAK_MARKS = [2, 3, 7, 14, 30, 60, 100, 365];
/** Different nights with at least one session, not necessarily in a row. */
export const NIGHT_MARKS = [10, 30, 100, 200, 365];
/** Minutes on the clock in one session. */
export const SITTING_MARKS = [30, 60, 120];
/** Pages in one session. */
export const HAUL_MARKS = [25, 50, 100];
/** Books finished with a date, any year, imported ones included. */
export const BOOK_MARKS = [1, 5, 10, 25, 50, 100];
/** Laps pressed on the timer (a session's splits). */
export const LAP_MARKS = [10, 50, 100, 500];
/** A timed session this many percent quicker than your own average before it. */
export const QUICK_MARKS = [10, 20, 30];
/** What a quick session needs: enough pages to mean something, and an average to beat. */
export const QUICK_MIN_PAGES = 10;
export const QUICK_MIN_BEFORE = 2;

export type BadgeKind = 'first' | 'pages' | 'hours' | 'streak' | 'nights' | 'sitting' | 'haul' | 'quick' | 'laps' | 'books' | 'finished';
/** Badges earned by the calendar as a whole rather than by one book: any book counts toward them. */
export const GLOBAL_KINDS: BadgeKind[] = ['streak', 'nights'];
export const isGlobal = (kind: BadgeKind) => GLOBAL_KINDS.includes(kind);

/**
 * A badge already earned. `value` is the mark (pages, hours, nights, minutes, percent, books); `date` is the
 * night it happened; `book_id` is the book read in the session that earned it (for streak and nights badges,
 * only the book read that night: those belong to no single book, see GLOBAL_KINDS).
 */
export type Earned = { id: string; kind: BadgeKind; value: number; date: string; text: string; run?: number; book_id: string; session_id?: string };

/** Badges already earned, with the day each one happened. Newest first. Worked out from the log every time, so there is nothing to backfill or migrate. */
export function earned(lib: Library): Earned[] {
  const out: Earned[] = [];
  const has = new Set<string>();
  const add = (e: Earned) => {
    if (has.has(e.id)) return;
    has.add(e.id);
    out.push(e);
  };
  let pages = 0;
  let seconds = 0;
  let run = 0;
  let nights = 0;
  let laps = 0;
  let prev = '';
  let timedPages = 0;
  let timedSeconds = 0;
  let timedBefore = 0;
  // Badges follow the calendar, not the order things were typed in.
  const ordered = [...lib.sessions].sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  for (const l of ordered) {
    const from = { date: l.date, book_id: l.book_id, session_id: l.id };
    if (!out.length) add({ id: 'first', kind: 'first', value: 1, ...from, text: 'First session on the clock' });
    for (const m of PAGE_MARKS) if (pages < m && pages + l.pages >= m) add({ id: `pages-${m}`, kind: 'pages', value: m, ...from, text: `${m.toLocaleString('en-US')} pages logged` });
    for (const h of HOUR_MARKS) if (seconds < h * 3600 && seconds + (l.seconds || 0) >= h * 3600) add({ id: `hours-${h}`, kind: 'hours', value: h, ...from, text: `${h} hour${h === 1 ? '' : 's'} of timed reading` });
    for (const m of SITTING_MARKS) if ((l.seconds || 0) >= m * 60) add({ id: `sitting-${m}`, kind: 'sitting', value: m, ...from, text: `${sittingWords(m)} in one sitting` });
    for (const m of HAUL_MARKS) if (l.pages >= m) add({ id: `haul-${m}`, kind: 'haul', value: m, ...from, text: `${m} pages in one sitting` });
    const split = l.splits?.length ?? 0;
    for (const m of LAP_MARKS) if (laps < m && laps + split >= m) add({ id: `laps-${m}`, kind: 'laps', value: m, ...from, text: `${m} laps on the timer` });
    if (isTimed(l)) {
      const faster = quickness(l, timedPages, timedSeconds, timedBefore);
      for (const m of QUICK_MARKS) if (faster >= m) add({ id: `quick-${m}`, kind: 'quick', value: m, ...from, text: `${m}% quicker than your average` });
      timedPages += l.pages;
      timedSeconds += l.seconds!;
      timedBefore++;
    }
    pages += l.pages;
    seconds += l.seconds || 0;
    laps += split;
    if (l.date !== prev) {
      run = prev && daysBetween(prev, l.date) === 1 ? run + 1 : 1;
      prev = l.date;
      nights++;
      if (STREAK_MARKS.includes(run)) add({ id: `streak-${run}`, kind: 'streak', value: run, ...from, run, text: `${run} nights in a row` });
      if (NIGHT_MARKS.includes(nights)) add({ id: `nights-${nights}`, kind: 'nights', value: nights, ...from, text: `${nights} nights of reading` });
    }
  }
  const read = new Set(lib.sessions.map((l) => l.book_id));
  const finished = lib.books.filter((b) => b.shelf === 'read' && b.finished).sort((a, b) => a.finished.localeCompare(b.finished) || a.added.localeCompare(b.added));
  finished.forEach((b, i) => {
    if (BOOK_MARKS.includes(i + 1)) add({ id: `books-${i + 1}`, kind: 'books', value: i + 1, date: b.finished, book_id: b.id, text: i ? `${i + 1} books finished` : 'First book finished' });
    if (read.has(b.id)) add({ id: `finished-${b.id}`, kind: 'finished', value: 1, date: b.finished, book_id: b.id, text: `Finished ${b.title}` });
  });
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** "30 minutes", "1 hour", "2 hours". */
export const sittingWords = (minutes: number) => (minutes < 60 ? `${minutes} minutes` : `${minutes / 60} hour${minutes === 60 ? '' : 's'}`);

/**
 * How much quicker one timed session was than the reader's own average before it, in whole percent of
 * seconds a page saved; 0 when it was slower, too short, or there is no average yet to beat.
 */
export function quickness(l: Pick<Session, 'pages' | 'seconds'>, pagesBefore: number, secondsBefore: number, sessionsBefore: number) {
  if (l.pages < QUICK_MIN_PAGES || !l.seconds || sessionsBefore < QUICK_MIN_BEFORE || !pagesBefore) return 0;
  const usual = secondsBefore / pagesBefore;
  return Math.max(0, Math.floor((1 - l.seconds / l.pages / usual) * 100));
}
