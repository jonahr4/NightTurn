// Badges: every mark the app can award (the catalog), which are earned (trends.earned), how far along
// the rest are, which book earned each one, and the story behind it. Every line is worked out from
// the sessions and books on record; nothing is stored, so nothing needs a backfill.
import { longDate, weekdayName } from './dates';
import { count, duration, paceText, percentOf, plural } from './format';
import { isTimed, streaks, totals } from './stats';
import {
  BOOK_MARKS,
  earned,
  HAUL_MARKS,
  HOUR_MARKS,
  isGlobal,
  LAP_MARKS,
  NIGHT_MARKS,
  PAGE_MARKS,
  QUICK_MARKS,
  QUICK_MIN_PAGES,
  quickness,
  SITTING_MARKS,
  sittingWords,
  STREAK_MARKS,
  type BadgeKind,
  type Earned,
} from './trends';
import type { Book, Library, Session } from './types';

/** One ladder of badges. `first` and `finished` are ladders of their own kind: one mark, or one per book. */
export type Family = { key: string; title: string; blurb: string; kinds: BadgeKind[] };

/** The marks of each kind, lowest first. `finished` has none: there is one per book. */
export const MARKS: Record<BadgeKind, number[]> = {
  first: [1],
  pages: PAGE_MARKS,
  hours: HOUR_MARKS,
  streak: STREAK_MARKS,
  nights: NIGHT_MARKS,
  sitting: SITTING_MARKS,
  haul: HAUL_MARKS,
  quick: QUICK_MARKS,
  laps: LAP_MARKS,
  books: BOOK_MARKS,
  finished: [],
};

/** The Badges page, top to bottom. */
export const FAMILIES: Family[] = [
  { key: 'pages', title: 'Pages logged', blurb: 'Every page counts, timed or written in by hand.', kinds: ['pages'] },
  { key: 'hours', title: 'Hours on the clock', blurb: 'Timed reading only.', kinds: ['hours'] },
  { key: 'books', title: 'Books finished', blurb: 'A count of finished books, then one page for each book you finish here.', kinds: ['books', 'finished'] },
  { key: 'streak', title: 'Nights in a row', blurb: 'Your reading as a whole: any book keeps a run going.', kinds: ['streak'] },
  { key: 'nights', title: 'Nights read', blurb: 'Different nights with a session, in a row or not.', kinds: ['nights'] },
  { key: 'sitting', title: 'In one sitting', blurb: 'Long sessions, by the clock and by the page.', kinds: ['sitting', 'haul'] },
  { key: 'quick', title: 'Getting quicker', blurb: `A timed session of ${QUICK_MIN_PAGES} pages or more, quicker a page than your own average before it.`, kinds: ['quick'] },
  { key: 'laps', title: 'Laps', blurb: 'Every press of Lap on the timer.', kinds: ['laps'] },
  { key: 'first', title: 'Beginnings', blurb: 'Where it started.', kinds: ['first'] },
];

/** The badge's full name: the same words `earned` gives it, so a locked badge and its earned self match. */
export function badgeName(kind: BadgeKind, value: number, book?: Pick<Book, 'title'>): string {
  switch (kind) {
    case 'first':
      return 'First session on the clock';
    case 'pages':
      return `${count(value)} pages logged`;
    case 'hours':
      return `${plural(value, 'hour')} of timed reading`;
    case 'streak':
      return `${value} nights in a row`;
    case 'nights':
      return `${value} nights of reading`;
    case 'sitting':
      return `${sittingWords(value)} in one sitting`;
    case 'haul':
      return `${value} pages in one sitting`;
    case 'quick':
      return `${value}% quicker than your average`;
    case 'laps':
      return `${value} laps on the timer`;
    case 'books':
      return value === 1 ? 'First book finished' : `${value} books finished`;
    case 'finished':
      return `Finished ${book?.title ?? 'a book'}`;
  }
}

/** What it takes, in one plain sentence. */
export function badgeNeeds(kind: BadgeKind, value: number, book?: Pick<Book, 'title'>): string {
  switch (kind) {
    case 'first':
      return 'Log your first session.';
    case 'pages':
      return `Log ${count(value)} pages in all, timed or written in by hand.`;
    case 'hours':
      return `Time ${plural(value, 'hour')} of reading on the clock. Sessions logged by hand do not count.`;
    case 'streak':
      return `Read ${value} nights in a row. Any session counts, in any book.`;
    case 'nights':
      return `Read on ${value} different nights. They do not need to be in a row.`;
    case 'sitting':
      return `Read for ${sittingWords(value)} in one timed session.`;
    case 'haul':
      return `Read ${value} pages in one session.`;
    case 'quick':
      return `Time a session of ${QUICK_MIN_PAGES} pages or more that is ${value}% quicker a page than your own average up to then.`;
    case 'laps':
      return `Press Lap ${plural(value, 'time')} on the timer, across all your sessions.`;
    case 'books':
      return value === 1 ? 'Finish a book. One imported from Goodreads counts.' : `Finish ${value} books. Books imported from Goodreads count.`;
    case 'finished':
      return `Finish ${book?.title ?? 'the book'}.`;
  }
}

/** What is printed on the page: a short figure and the word under it. */
export function badgeFace(b: Pick<Earned, 'kind' | 'value'> & Partial<Earned>): { figure: string; unit: string } {
  const v = b.value;
  switch (b.kind) {
    case 'pages':
      return { figure: v >= 1000 ? `${v / 1000}k` : count(v), unit: 'pages' };
    case 'hours':
      return { figure: `${v}h`, unit: 'timed' };
    case 'streak':
      return { figure: String(v), unit: 'in a row' };
    case 'nights':
      return { figure: String(v), unit: 'nights' };
    case 'sitting':
      return { figure: v < 60 ? `${v}m` : `${v / 60}h`, unit: 'sitting' };
    case 'haul':
      return { figure: String(v), unit: 'at once' };
    case 'quick':
      return { figure: `${v}%`, unit: 'quicker' };
    case 'laps':
      return { figure: String(v), unit: 'laps' };
    case 'books':
      return { figure: String(v), unit: v === 1 ? 'book' : 'books' };
    case 'first':
      return { figure: '1st', unit: 'session' };
    case 'finished':
      return { figure: '', unit: 'finished' };
  }
}

/** The short name under a badge in a grid. */
export function badgeLabel(b: Pick<Earned, 'kind' | 'value' | 'text'> & Partial<Earned>) {
  switch (b.kind) {
    case 'pages':
      return `${count(b.value)} pages`;
    case 'hours':
      return `${plural(b.value, 'hour')} timed`;
    case 'streak':
      return `${b.value} nights in a row`;
    case 'nights':
      return `${b.value} nights`;
    case 'sitting':
      return `${sittingWords(b.value)} straight`;
    case 'haul':
      return `${b.value} pages at once`;
    case 'quick':
      return `${b.value}% quicker`;
    case 'laps':
      return `${b.value} laps`;
    case 'books':
      return b.value === 1 ? 'First book' : `${b.value} books`;
    case 'first':
      return 'First session';
    case 'finished':
      return b.text.replace(/^Finished /, '');
  }
}

/** Where the reader stands on every measure a badge is judged by. Computed once per board. */
export type Standing = {
  sessions: number;
  pages: number;
  timedSeconds: number;
  streak: number;
  longest: number;
  nights: number;
  longestSitting: number;
  biggestSitting: number;
  quickest: number;
  laps: number;
  books: number;
};

export function standing(lib: Library, today: string): Standing {
  const s = streaks(lib.sessions, today);
  const ordered = [...lib.sessions].sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  let tp = 0;
  let ts = 0;
  let tn = 0;
  let quickest = 0;
  for (const l of ordered) {
    if (!isTimed(l)) continue;
    quickest = Math.max(quickest, quickness(l, tp, ts, tn));
    tp += l.pages;
    ts += l.seconds!;
    tn++;
  }
  return {
    sessions: lib.sessions.length,
    pages: totals(lib.sessions).pages,
    timedSeconds: totals(lib.sessions).seconds,
    streak: s.current,
    longest: s.longest,
    nights: s.days.size,
    longestSitting: Math.max(0, ...lib.sessions.map((l) => l.seconds || 0)),
    biggestSitting: Math.max(0, ...lib.sessions.map((l) => l.pages)),
    quickest,
    laps: lib.sessions.reduce((n, l) => n + (l.splits?.length ?? 0), 0),
    books: lib.books.filter((b) => b.shelf === 'read' && b.finished).length,
  };
}

/** How far along a badge is: `now` of `to` in one unit, the share done (0 to 100), and both in words. */
export type Progress = { now: number; to: number; pct: number; of: string; left: string };

const share = (now: number, to: number) => (to > 0 ? Math.max(0, Math.min(100, (now / to) * 100)) : 0);

/** Progress towards one mark. A badge already earned is at 100; this is for the ones still to come. */
export function progressOf(kind: BadgeKind, value: number, st: Standing, book?: Book): Progress {
  const p = (now: number, to: number, of: string, left: string): Progress => ({ now, to, pct: share(now, to), of, left });
  switch (kind) {
    case 'first':
      return p(st.sessions, 1, st.sessions ? 'Logged' : 'No sessions yet', 'One session to go');
    case 'pages':
      return p(st.pages, value, `${count(st.pages)} of ${count(value)} pages`, `${plural(Math.max(0, value - st.pages), 'page')} to go`);
    case 'hours':
      return p(st.timedSeconds, value * 3600, `${duration(st.timedSeconds)} of ${plural(value, 'hour')} timed`, `${duration(Math.max(0, value * 3600 - st.timedSeconds))} to go`);
    case 'streak':
      return p(st.streak, value, `${st.streak} of ${value} nights in a row right now`, `${plural(Math.max(0, value - st.streak), 'more night')} in a row`);
    case 'nights':
      return p(st.nights, value, `${st.nights} of ${value} nights`, `${plural(Math.max(0, value - st.nights), 'more night')}`);
    case 'sitting':
      return p(st.longestSitting, value * 60, `Longest so far ${duration(st.longestSitting)} of ${sittingWords(value)}`, `${duration(Math.max(0, value * 60 - st.longestSitting))} longer in one session`);
    case 'haul':
      return p(st.biggestSitting, value, `Most so far ${st.biggestSitting} of ${value} pages`, `${plural(Math.max(0, value - st.biggestSitting), 'more page')} in one session`);
    case 'quick':
      return p(st.quickest, value, st.quickest ? `Best so far ${st.quickest}% quicker of ${value}%` : `Not yet quicker than your average`, `${Math.max(0, value - st.quickest)}% quicker than your best so far`);
    case 'laps':
      return p(st.laps, value, `${st.laps} of ${value} laps`, `${plural(Math.max(0, value - st.laps), 'lap')} to go`);
    case 'books':
      return p(st.books, value, `${st.books} of ${plural(value, 'book')}`, `${plural(Math.max(0, value - st.books), 'book')} to go`);
    case 'finished': {
      const total = book?.total_pages ?? 0;
      const at = book?.current_page ?? 0;
      return total ? p(at, total, `Page ${count(at)} of ${count(total)}, ${percentOf(at, total)}%`, `${plural(Math.max(0, total - at), 'page')} to go`) : p(0, 1, 'No page count yet', 'Add the page count to see how far');
    }
  }
}

/** One badge on the board, earned or not. */
export type Tile = {
  id: string;
  kind: BadgeKind;
  value: number;
  name: string;
  label: string;
  needs: string;
  /** Set once earned: the night and the book. */
  earned: Earned | null;
  progress: Progress;
  /** For a finished-book badge, the book; for an earned one, the book that earned it. Never set for streak and nights badges. */
  bookId: string | null;
  global: boolean;
};

function tileFor(kind: BadgeKind, value: number, got: Map<string, Earned>, st: Standing, lib: Library, book?: Book): Tile {
  const id = kind === 'finished' ? `finished-${book!.id}` : kind === 'first' ? 'first' : `${kind}-${value}`;
  const e = got.get(id) ?? null;
  const name = badgeName(kind, value, book);
  const progress = e ? { ...progressOf(kind, value, st, book), pct: 100 } : progressOf(kind, value, st, book);
  const global = isGlobal(kind);
  const bookId = global ? null : kind === 'finished' ? book!.id : e && lib.books.some((b) => b.id === e.book_id) ? e.book_id : null;
  return { id, kind, value, name, label: badgeLabel({ kind, value, text: name }), needs: badgeNeeds(kind, value, book), earned: e, progress, bookId, global };
}

export type Board = {
  families: { family: Family; tiles: Tile[] }[];
  earned: number;
  total: number;
  /** The badges in progress that are closest to done, most done first. */
  closest: Tile[];
};

/** Every badge, earned or not, in the Badges page's order. */
export function badgeBoard(lib: Library, today: string): Board {
  const got = new Map(earned(lib).map((e) => [e.id, e]));
  const st = standing(lib, today);
  const families = FAMILIES.map((family) => {
    const tiles: Tile[] = [];
    for (const kind of family.kinds) {
      if (kind !== 'finished') {
        for (const m of MARKS[kind]) tiles.push(tileFor(kind, m, got, st, lib));
        continue;
      }
      // One per book: the ones finished (newest first), then the ones on the go, nearest the end first.
      const done = [...got.values()].filter((e) => e.kind === 'finished').sort((a, b) => b.date.localeCompare(a.date));
      for (const e of done) {
        const book = lib.books.find((b) => b.id === e.book_id);
        if (book) tiles.push(tileFor('finished', 1, got, st, lib, book));
      }
      const going = lib.books.filter((b) => b.shelf === 'current' && !got.has(`finished-${b.id}`));
      for (const b of going.map((b) => tileFor('finished', 1, got, st, lib, b)).sort((x, y) => y.progress.pct - x.progress.pct)) tiles.push(b);
    }
    return { family, tiles };
  });
  const all = families.flatMap((f) => f.tiles);
  const closest = all.filter((t) => !t.earned && t.progress.pct > 0).sort((a, b) => b.progress.pct - a.progress.pct);
  return { families, earned: all.filter((t) => t.earned).length, total: all.length, closest };
}

/** For a row of badges on Habit or Speed: */
/** earned tiles newest first, then for each kind the first one not earned yet. */
export function shelfTiles(tiles: Tile[]): Tile[] {
  const earned = tiles.filter((t) => t.earned).sort((a, b) => b.earned!.date.localeCompare(a.earned!.date));
  const next = new Map<string, Tile>();
  for (const t of tiles) if (!t.earned && !next.has(t.kind)) next.set(t.kind, t);
  return [...earned, ...[...next.values()].sort((a, b) => b.progress.pct - a.progress.pct)];
}

/** One badge by id, earned or not; null for an id the app has never had or a book that is gone. */
export function badgeTile(lib: Library, id: string, today: string): Tile | null {
  const got = new Map(earned(lib).map((e) => [e.id, e]));
  const st = standing(lib, today);
  if (id === 'first') return tileFor('first', 1, got, st, lib);
  const finished = /^finished-(.+)$/.exec(id);
  if (finished) {
    const book = lib.books.find((b) => b.id === finished[1]);
    return book ? tileFor('finished', 1, got, st, lib, book) : null;
  }
  const m = /^([a-z]+)-(\d+)$/.exec(id);
  if (!m) return null;
  const kind = m[1] as BadgeKind;
  const value = Number(m[2]);
  if (!MARKS[kind]?.includes(value)) return null;
  return tileFor(kind, value, got, st, lib);
}

/** The badges a book earned, newest first. Streak and nights badges belong to no single book, so never appear here. */
export function badgesOnBook(lib: Library, bookId: string): Earned[] {
  return earned(lib).filter((e) => e.book_id === bookId && !isGlobal(e.kind));
}

/**
 * The badges one session earned, by the rules in `earned`. Most name their session. Finishing a book
 * does not, so those go to the session that read its last page on the day it was finished.
 */
export function badgesOnSession(lib: Library, sessionId: string): Earned[] {
  const s = lib.sessions.find((x) => x.id === sessionId);
  if (!s) return [];
  const book = lib.books.find((b) => b.id === s.book_id);
  const toTheEnd = (x: Session) => !!book?.total_pages && x.book_id === s.book_id && x.end_page != null && x.end_page >= book.total_pages;
  const finishedIt = toTheEnd(s) && !lib.sessions.some((x) => x.date === s.date && x.at > s.at && toTheEnd(x));
  return earned(lib).filter((e) => (e.session_id ? e.session_id === s.id : finishedIt && e.book_id === s.book_id && e.date === s.date));
}

/** Badges a change to the library earned: in `after` but not in `before`. For the moment right after Stop. */
export function newlyEarned(before: Library, after: Library): Earned[] {
  const had = new Set(earned(before).map((e) => e.id));
  return earned(after).filter((e) => !had.has(e.id));
}

export type BadgeStory = {
  badge: Earned;
  /** "Earned Saturday, Dec 5, 2026". */
  when: string;
  lines: string[];
  /** Where this badge sits in its ladder, for kinds with more than one mark. */
  ladder: {
    earned: number;
    total: number;
    marks: number[];
    reached: number;
  } | null;
  /** The next badge of the same kind, and how far along you are towards it. */
  next: { text: string; left: string; pct: number } | null;
  /** The book that earned it. Null for streak and nights badges, which belong to no single book. */
  bookId: string | null;
  global: boolean;
};

export function badgeStory(lib: Library, id: string, today: string): BadgeStory | null {
  const all = earned(lib);
  const badge = all.find((b) => b.id === id);
  if (!badge) return null;
  const book = lib.books.find((b) => b.id === badge.book_id);
  const title = book?.title ?? 'a book no longer on your shelves';
  const session = badge.session_id ? lib.sessions.find((s) => s.id === badge.session_id) : undefined;
  const sum = totals(lib.sessions);
  const timed = totals(lib.sessions.filter(isTimed));
  const st = standing(lib, today);
  const global = isGlobal(badge.kind);
  const lines: string[] = [];
  let next: BadgeStory['next'] = null;

  const nextOf = (marks: number[], now: number, name: (m: number) => string, left: (n: number) => string) => {
    const m = marks.find((x) => x > now);
    if (!m) return null;
    const below = [...marks].reverse().find((x) => x <= now) ?? 0;
    return {
      text: name(m),
      left: left(m - now),
      pct: Math.max(0, Math.min(100, ((now - below) / (m - below)) * 100)),
    };
  };
  /** The next mark of this kind not earned yet, with progress from the standing. */
  const nextLocked = () => {
    const m = MARKS[badge.kind].find((x) => !all.some((e) => e.id === `${badge.kind}-${x}`));
    if (m == null) return null;
    const p = progressOf(badge.kind, m, st);
    return { text: badgeName(badge.kind, m), left: p.left, pct: p.pct };
  };
  const inSession = session ? `${plural(session.pages, 'page')}${session.seconds ? ` in ${duration(session.seconds)}` : ''}` : '';

  switch (badge.kind) {
    case 'first': {
      if (session) lines.push(`Your first session on the clock: ${plural(session.pages, 'page')} of ${title}${session.seconds ? ` in ${duration(session.seconds)}` : ''}.`);
      lines.push(`Since then, ${plural(sum.sessions, 'session')} and ${plural(sum.pages, 'page')}.`);
      break;
    }
    case 'pages': {
      lines.push(`You passed ${count(badge.value)} pages during a session of ${title}.`);
      lines.push(`You are at ${count(sum.pages)} pages now.`);
      next = nextOf(
        PAGE_MARKS,
        sum.pages,
        (m) => `${count(m)} pages logged`,
        (n) => `${plural(n, 'page')} to go`,
      );
      break;
    }
    case 'hours': {
      lines.push(`You passed ${plural(badge.value, 'hour')} on the clock while reading ${title}. Only timed sessions count.`);
      lines.push(`You have timed ${duration(timed.seconds)} in all.`);
      next = nextOf(
        HOUR_MARKS.map((h) => h * 3600),
        timed.seconds,
        (m) => `${plural(m / 3600, 'hour')} of timed reading`,
        (n) => `${duration(n)} to go`,
      );
      break;
    }
    case 'streak': {
      const s = streaks(lib.sessions, today);
      lines.push(`${badge.value} nights in a row with at least one session, reached on ${longDate(badge.date)}.`);
      lines.push(s.current > 1 ? `Your streak right now is ${s.current} nights; your longest is ${s.longest}.` : `Your longest run is ${plural(s.longest, 'night')}.`);
      // The next streak badge not earned yet. (Counting from tonight's run alone pointed a reader with no run
      // going back at the 2-night badge they already had.)
      next = nextLocked();
      break;
    }
    case 'nights': {
      lines.push(`Your ${ordinal(badge.value)} night with a session was ${longDate(badge.date)}.`);
      lines.push(`You have read on ${plural(st.nights, 'night')} in all.`);
      next = nextLocked();
      break;
    }
    case 'sitting':
    case 'haul': {
      lines.push(`On ${longDate(badge.date)} you read ${plural(session?.pages ?? badge.value, 'page')} of ${title} in one go${session?.seconds ? `, ${duration(session.seconds)} on the clock` : ''}.`);
      lines.push(badge.kind === 'sitting' ? `Your longest timed session is ${duration(st.longestSitting)}.` : `The most pages you have read in one session is ${st.biggestSitting}.`);
      next = nextLocked();
      break;
    }
    case 'quick': {
      if (session?.seconds) lines.push(`${inSession} of ${title}: ${paceText(session.seconds / session.pages)} seconds a page, at least ${badge.value}% quicker than your average up to that night.`);
      lines.push(`Your best so far is ${st.quickest}% quicker.`);
      next = nextLocked();
      break;
    }
    case 'laps': {
      lines.push(`Your ${ordinal(badge.value)} lap came during a session of ${title}.`);
      lines.push(`${plural(st.laps, 'lap')} in all.`);
      next = nextLocked();
      break;
    }
    case 'books': {
      lines.push(`${book ? book.title : 'A book no longer on your shelves'} was your ${badge.value === 1 ? 'first finished book' : `${ordinal(badge.value)} finished book`}, on ${longDate(badge.date)}.`);
      lines.push(`${plural(st.books, 'book')} finished in all.`);
      next = nextLocked();
      break;
    }
    case 'finished': {
      const mine = lib.sessions.filter((s) => s.book_id === badge.book_id);
      const t = totals(mine);
      const tt = totals(mine.filter(isTimed));
      const started = mine.reduce((min, s) => (s.date < min ? s.date : min), badge.date);
      lines.push(`You finished ${title}${book?.author ? ` by ${book.author}` : ''} on ${longDate(badge.date)}.`);
      lines.push(`${plural(t.sessions, 'session')} and ${plural(t.pages, 'page')} logged${tt.seconds ? `, ${duration(tt.seconds)} on the clock` : ''}.`);
      if (tt.pages && tt.seconds) lines.push(`${paceText(tt.seconds / tt.pages)} seconds a page while timed.`);
      if (started < badge.date) lines.push(`From your first logged session to the last page: ${longDate(started)} to ${longDate(badge.date)}.`);
      break;
    }
  }
  if (global) lines.push(book ? `This one belongs to your reading as a whole, not to one book. That night it was ${book.title}.` : 'This one belongs to your reading as a whole, not to one book.');

  const marks = MARKS[badge.kind];
  return {
    badge,
    when: `Earned ${weekdayName(badge.date)}, ${longDate(badge.date)}`,
    lines,
    ladder: marks.length > 1 ? { earned: all.filter((b) => b.kind === badge.kind).length, total: marks.length, marks, reached: badge.value } : null,
    next,
    bookId: book && !global ? book.id : null,
    global,
  };
}

const ordinal = (n: number) => {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${count(n)}${teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
};
