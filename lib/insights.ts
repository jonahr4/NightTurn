// Everything the app works out from the log: forecasts, goals, milestones, recaps.
import { addDays, dayOf, daysBetween, longDate, monthName, shortDate, weekdayName } from './dates';
import { clock, count, duration, paceWithUnit, percentOf, plural } from './format';
import { pastGoal, pastGoalLine, readIn } from './goals';
import { averagePace, isTimed, records, streaks, totals } from './stats';
import { chronological, HOUR_MARKS, PAGE_MARKS, thenNow } from './trends';
import type { Book, Library, Session } from './types';

const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);

export function byDay(sessions: Session[]) {
  const map = new Map<string, number>();
  for (const l of sessions) map.set(l.date, (map.get(l.date) || 0) + l.pages);
  return map;
}

/** Seconds per page to expect for one book: its own pace once there is enough of it. */
export function paceFor(lib: Library, bookId?: string): number | null {
  const mine = lib.sessions.filter((l) => l.book_id === bookId && (l.seconds ?? 0) > 0);
  return sum(mine, (l) => l.pages) >= 10 ? averagePace(mine) : averagePace(lib.sessions);
}

export type Forecast = { left: number; seconds: number | null; date: string | null; nights: number | null; perNight: number | null; basis: 'none' | 'rhythm' | 'nightly' };

/**
 * When will this book be done? With a recent rhythm (3+ nights in two weeks) it gives a
 * date from that rhythm. Otherwise it says how many typical nights remain, without
 * pretending to know which nights those will be.
 */
export function forecast(lib: Library, book: Book, today = dayOf()): Forecast | null {
  if (!book.total_pages || book.shelf === 'read') return null;
  const left = book.total_pages - book.current_page;
  if (left <= 0) return null;
  const pace = paceFor(lib, book.id);
  const out: Forecast = { left, seconds: pace ? left * pace : null, date: null, nights: null, perNight: null, basis: 'none' };
  const mine = byDay(lib.sessions.filter((l) => l.book_id === book.id));
  const every = byDay(lib.sessions);
  const source = mine.size >= 2 ? mine : every;
  if (!source.size) return out;
  const recent = [...source.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-6);
  out.perNight = sum(recent, (e) => e[1]) / recent.length;
  out.nights = Math.ceil(left / out.perNight);
  const from = addDays(today, -13);
  const window = [...every.entries()].filter(([d]) => d >= from && d <= today);
  if (window.length >= 3) {
    const first = window.map((e) => e[0]).sort()[0];
    const span = Math.max(7, daysBetween(first, today) + 1);
    const perDay = sum(window, (e) => e[1]) / span;
    out.date = addDays(today, Math.max(0, Math.ceil(left / perDay) - (every.has(today) ? 0 : 1)));
    out.basis = 'rhythm';
  } else {
    out.date = addDays(today, out.nights - (every.has(today) ? 0 : 1));
    out.basis = 'nightly';
  }
  return out;
}

export function forecastLine(f: Forecast | null): string {
  if (!f || !f.nights || !f.date) return '';
  return f.basis === 'rhythm'
    ? `On track to finish ${shortDate(f.date)} at your recent rhythm.`
    : `${plural(f.nights, 'more night')} like your usual ${Math.round(f.perNight!)} pages. Nightly from now, done ${shortDate(f.date)}.`;
}

/** The same forecast in a few words, for Tonight and the recap: "About 6 more nights. Done around Dec 25." */
export function forecastShort(f: Forecast | null): string {
  if (!f || !f.nights || !f.date) return '';
  return f.basis === 'rhythm' ? `Done around ${shortDate(f.date)} at your recent pace.` : `About ${plural(f.nights, 'more night')}. Done around ${shortDate(f.date)}.`;
}

/**
 * The forecast as its own small section after a session: the date, then the reasoning behind it,
 * so "Done around Dec 25" is never a bare claim. Null when there is nothing to go on yet.
 */
export function finishEstimate(f: Forecast | null): { when: string; why: string[] } | null {
  if (!f || !f.nights || !f.date) return null;
  const why = [`${plural(f.left, 'page')} left${f.seconds ? `, about ${duration(f.seconds)} of reading at your pace in this book` : ''}.`];
  why.push(
    f.basis === 'rhythm'
      ? 'Going by how often you have read over the last two weeks.'
      : `${plural(f.nights, 'more night')} at your usual ${plural(Math.round(f.perNight!), 'page')} a night.`,
  );
  return { when: `Around ${weekdayName(f.date)}, ${shortDate(f.date)}`, why };
}

/** The expected finish on a book's progress graph, once its line is tapped: the day, and what the day comes from. */
export function finishBasis(f: Forecast | null, today: string): { when: string; why: string } | null {
  if (!f || !f.nights || !f.date) return null;
  const far = daysBetween(today, f.date) > 300 ? `, ${f.date.slice(0, 4)}` : '';
  return {
    when: `Expected finish ${monthName(f.date)} ${Number(f.date.slice(8, 10))}${far}`,
    why:
      f.basis === 'rhythm'
        ? `Based on the ${plural(f.left, 'page')} left and how much you have read, in any book, over the last two weeks.`
        : `Based on the ${plural(f.left, 'page')} left at your usual ${plural(Math.round(f.perNight!), 'page')} a night, reading every night from now.`,
  };
}

const BUCKETS: [string, string, (h: number) => boolean][] = [
  ['late', 'after midnight', (h) => h < 5],
  ['morning', 'in the morning', (h) => h < 12],
  ['afternoon', 'in the afternoon', (h) => h < 17],
  ['evening', 'in the evening', (h) => h < 21],
  ['night', 'late at night', () => true],
];

/** Speed by the time of day a timed session started. Only claims a best with enough data. */
export function timeOfDay(sessions: Session[]) {
  const groups = new Map<string, { key: string; label: string; sessions: number; pages: number; seconds: number }>();
  for (const l of sessions) {
    if (!((l.seconds ?? 0) > 0)) continue;
    const hour = new Date(Date.parse(l.at) - l.seconds! * 1000).getHours();
    const [key, label] = BUCKETS.find((b) => b[2](hour))!;
    const g = groups.get(key) || { key, label, sessions: 0, pages: 0, seconds: 0 };
    g.sessions++;
    g.pages += l.pages;
    g.seconds += l.seconds!;
    groups.set(key, g);
  }
  const rows = BUCKETS.flatMap((b) => groups.get(b[0]) ?? []).map((g) => ({ ...g, pace: g.seconds / g.pages }));
  const solid = rows.filter((r) => r.sessions >= 2);
  const best = solid.length >= 2 ? solid.reduce((a, b) => (b.pace < a.pace ? b : a)) : null;
  const usual = rows.length ? rows.reduce((a, b) => (b.sessions > a.sessions ? b : a)) : null;
  return { rows, best, usual };
}


/**
 * Something close to reached. `need`/`goal` and `from`/`at`/`to` drive the Within reach card (a bar from the
 * last mark passed to this one); `of` is where you are in absolute terms; `text` is Tonight's one line.
 */
export type Milestone = {
  id: string;
  text: string;
  weight: number;
  bookId?: string;
  kind: 'book' | 'pages' | 'hours' | 'streak';
  /** How much is left, in words ("38 pages"). */
  need: string;
  /** What it gets you ("50% of Dune"). */
  goal: string;
  /** Where you are against the mark, in one unit ("Page 120 of 150, the 50% page"). */
  of: string;
  /** The badge this mark earns (lib/badges), when it is one. Quarter marks of a book and the streak record are not. */
  badge?: string;
  /** Progress from the last mark passed to this one. */
  from: number;
  at: number;
  to: number;
};

/** The closest things within reach, nearest first. */
export function milestones(lib: Library, today = dayOf()): Milestone[] {
  const out: Milestone[] = [];
  const all = totals(lib.sessions);
  const s = streaks(lib.sessions, today);
  for (const b of lib.books) {
    if (b.shelf !== 'current' || !b.total_pages) continue;
    const pct = (b.current_page / b.total_pages) * 100;
    const mark = [25, 50, 75, 100].find((m) => m > pct);
    if (!mark) continue;
    const to = Math.ceil((mark / 100) * b.total_pages);
    const need = to - b.current_page;
    const goal = mark === 100 ? `Finish ${b.title}` : `${mark}% of ${b.title}`;
    out.push({
      id: `book-${b.id}`, bookId: b.id, kind: 'book', weight: need / 40,
      badge: mark === 100 && lib.sessions.some((l) => l.book_id === b.id) ? `finished-${b.id}` : undefined,
      text: mark === 100 ? `${plural(need, 'page')} to finish ${b.title}` : `${plural(need, 'page')} to ${mark}% of ${b.title}`,
      need: plural(need, 'page'), goal,
      of: mark === 100 ? `Page ${count(b.current_page)} of ${count(to)}` : `Page ${count(b.current_page)} of ${count(to)}, the ${mark}% page`,
      from: Math.ceil(((mark - 25) / 100) * b.total_pages), at: b.current_page, to,
    });
  }
  const pi = PAGE_MARKS.findIndex((m) => m > all.pages);
  if (pi >= 0) {
    const pages = PAGE_MARKS[pi];
    const need = pages - all.pages;
    out.push({
      id: 'pages', kind: 'pages', weight: need / 40, badge: `pages-${pages}`,
      text: `${plural(need, 'more page')} until ${count(pages)} pages logged`,
      need: plural(need, 'page'), goal: `${count(pages)} pages logged`,
      of: `${count(all.pages)} of ${count(pages)} pages so far`,
      from: pi ? PAGE_MARKS[pi - 1] : 0, at: all.pages, to: pages,
    });
  }
  const hi = HOUR_MARKS.findIndex((m) => m * 3600 > all.seconds);
  if (hi >= 0) {
    const hours = HOUR_MARKS[hi];
    const need = hours * 3600 - all.seconds;
    out.push({
      id: 'hours', kind: 'hours', weight: need / 2400, badge: `hours-${hours}`,
      text: `${duration(need)} to ${plural(hours, 'hour')} timed`,
      need: duration(need), goal: `${plural(hours, 'hour')} on the clock`,
      of: `${duration(all.seconds)} of ${plural(hours, 'hour')} timed so far`,
      from: hi ? HOUR_MARKS[hi - 1] * 3600 : 0, at: all.seconds, to: hours * 3600,
    });
  }
  if (s.current > 0 && s.current <= s.longest) {
    const need = s.longest + 1 - s.current;
    out.push({
      id: 'streak', kind: 'streak', weight: need,
      text: `${plural(need, 'more night')} to your longest streak`,
      need: plural(need, 'more night'), goal: `Longest streak ever (${s.longest + 1} nights)`,
      of: `${s.current} of ${s.longest + 1} nights in a row`,
      from: 0, at: s.current, to: s.longest + 1,
    });
  }
  return out.sort((a, b) => a.weight - b.weight);
}

export function goalStatus(lib: Library, today = dayOf()) {
  const goals = lib.settings.goals;
  const year = today.slice(0, 4);
  const out: {
    books?: { goal: number; done: number; left: number; expected: number; projected: number; daysLeft: number; behind: number; year: string };
    pages?: { goal: number; done: number; left: number; hit: number };
  } = {};
  if (goals.books_year && !pastGoal(goals, Number(year))) {
    const done = readIn(lib, year);
    const dayNo = daysBetween(`${year}-01-01`, today) + 1;
    const length = daysBetween(`${year}-01-01`, `${year}-12-31`) + 1;
    const expected = (goals.books_year * dayNo) / length;
    out.books = {
      goal: goals.books_year,
      done,
      left: Math.max(0, goals.books_year - done),
      expected,
      projected: Math.floor((done / dayNo) * length),
      daysLeft: length - dayNo,
      behind: Math.max(0, Math.floor(expected) - done),
      year,
    };
  }
  if (goals.pages_day) {
    const days = byDay(lib.sessions);
    const done = days.get(today) || 0;
    let hit = 0;
    for (let i = 0; i < 7; i++) if ((days.get(addDays(today, -i)) || 0) >= goals.pages_day) hit++;
    out.pages = { goal: goals.pages_day, done, left: Math.max(0, goals.pages_day - done), hit };
  }
  return out;
}

export function goalLine(b: NonNullable<ReturnType<typeof goalStatus>['books']>) {
  if (!b.left) return `${b.year} goal reached: ${b.done} of ${b.goal} books.`;
  if (b.behind) return `${plural(b.behind, 'book')} behind your ${b.year} goal. ${b.left} to go in ${plural(b.daysLeft, 'day')}.`;
  return `On pace for ${b.year}: ${b.done} of ${b.goal} books.`;
}

/**
 * Tonight's welcome when nothing has been read in the last seven nights, in place of a row of zeros.
 * Warm and personal, but only true things: the last night read and where the book was left.
 */
export function quietWeek(lib: Pick<Library, 'sessions'>, book: Pick<Book, 'title' | 'current_page'> | undefined, today = dayOf()): { title: string; body: string } | null {
  const from = addDays(today, -6);
  if (lib.sessions.some((l) => l.date >= from && l.date <= today)) return null;
  const last = lib.sessions.reduce((m, l) => (l.date > m && l.date <= today ? l.date : m), '');
  if (!last) {
    return {
      title: 'Your first night starts here',
      body: book ? `Open ${book.title}, press Start reading, and this is where your nights will add up.` : 'Pick a book, press Start reading, and this is where your nights will add up.',
    };
  }
  const when = last.slice(0, 4) === today.slice(0, 4) ? `${weekdayName(last)}, ${shortDate(last)}` : longDate(last);
  const place = book ? (book.current_page ? ` ${book.title} is still open at page ${book.current_page}.` : ` ${book.title} is ready when you are.`) : '';
  return { title: 'Welcome back', body: `You last read on ${when}.${place}` };
}

/** The yearly goal in a few words, for Tonight. */
export function goalShort(b: NonNullable<ReturnType<typeof goalStatus>['books']>) {
  if (!b.left) return `Goal reached: ${b.done} of ${b.goal} books.`;
  if (b.behind) return `${plural(b.behind, 'book')} behind. ${b.left} to go.`;
  return `On pace: ${b.done} of ${b.goal} books.`;
}

/** The next unread book of a series, from the shelves. */
export function nextInSeries(lib: Library, book?: Book): Book | null {
  if (!book?.series?.position) return null;
  const { name, position } = book.series;
  return (
    lib.books
      .filter((b) => b.shelf === 'want' && b.series?.name === name && (b.series.position ?? 0) > position)
      .sort((a, b) => a.series!.position! - b.series!.position!)[0] || null
  );
}

export type Insight = {
  kind: string;
  tone?: 'good' | 'bad';
  text: string;
  go: { to: 'book'; id: string } | { to: 'progress'; view: 'habit' | 'speed' | 'books' } | { to: 'start' } | { to: 'goals' };
};

/** Live lines for Tonight, each pointing at where the detail lives. */
export function insights(lib: Library, book: Book | undefined, today = dayOf()): Insight[] {
  const out: Insight[] = [];
  const s = streaks(lib.sessions, today);
  const goals = goalStatus(lib, today);
  if (book) {
    const f = forecast(lib, book, today);
    if (f?.nights) out.push({ kind: 'Finish line', text: forecastShort(f), go: { to: 'book', id: book.id } });
  }
  if (goals.pages) {
    const p = goals.pages;
    out.push({
      kind: 'Tonight',
      tone: p.left ? undefined : 'good',
      text: p.left ? `${plural(p.left, 'page')} to go of ${p.goal}.` : `${p.goal} pages done.`,
      go: { to: 'progress', view: 'books' },
    });
  }
  if (goals.books) out.push({ kind: 'This year', tone: goals.books.behind ? 'bad' : 'good', text: goalShort(goals.books), go: { to: 'progress', view: 'books' } });
  const past = pastGoal(lib.settings.goals, Number(today.slice(0, 4)));
  if (past) out.push({ kind: 'New year', text: `Set your ${today.slice(0, 4)} goal. ${pastGoalLine(lib, past)}`, go: { to: 'goals' } });
  // Per book: the book of the latest timed session, never a mix. One session a side is too thin
  // for Tonight; the Speed view still shows it, marked early days.
  const latest = chronological(lib.sessions.filter(isTimed)).pop();
  const latestBook = latest && lib.books.find((b) => b.id === latest.book_id);
  const tn = latestBook ? thenNow(lib.sessions, latestBook.id, latestBook.total_pages) : null;
  if (latestBook && tn && tn.k >= 2 && tn.change! >= 3) out.push({ kind: 'Speed', tone: 'good', text: `${Math.round(tn.change!)}% faster than when you started ${latestBook.title}.`, go: { to: 'progress', view: 'speed' } });
  const next = milestones(lib, today)[0];
  if (next) out.push({ kind: 'Next up', text: next.text, go: next.bookId ? { to: 'book', id: next.bookId } : { to: 'progress', view: 'books' } });
  const t = timeOfDay(lib.sessions);
  if (t.best) out.push({ kind: 'Your hour', text: `You read fastest ${t.best.label}.`, go: { to: 'progress', view: 'speed' } });
  else if (t.usual && t.usual.sessions >= 3) out.push({ kind: 'Your hour', text: `You mostly read ${t.usual.label}.`, go: { to: 'progress', view: 'speed' } });
  if (!s.readToday && s.current >= 2) out.unshift({ kind: 'Streak', tone: 'bad', text: `${s.current} nights in a row. Read tonight to keep it.`, go: { to: 'start' } });
  return out.slice(0, 4);
}

export type RecapLine = { tone?: 'record' | 'good' | 'bad'; text: string };

/** What one logged session changed, for the sheet shown right after Stop. */
export function recap(before: Library, after: Library, sessionId: string, today = dayOf()) {
  const session = after.sessions.find((l) => l.id === sessionId);
  if (!session) return null;
  const book = after.books.find((b) => b.id === session.book_id)!;
  const old = before.books.find((b) => b.id === session.book_id) ?? book;
  const lines: RecapLine[] = [];
  const was = records(before.sessions);
  const now = records(after.sessions);
  if (now.fastest?.lap.id === sessionId && was.fastest) lines.push({ tone: 'record', text: `New fastest 10 pages: ${clock(now.fastest.value)}, was ${clock(was.fastest.value)}.` });
  if (now.best?.lap.id === sessionId && was.best) lines.push({ tone: 'record', text: `New best average pace: ${paceWithUnit(now.best.value)}.` });
  const usual = averagePace(before.sessions);
  if (session.pace && usual) {
    const diff = Math.round(Math.abs(usual - session.pace) * session.pages);
    if (diff >= 1) lines.push(session.pace < usual ? { tone: 'good', text: `${clock(diff)} faster than your usual pace.` } : { tone: 'bad', text: `${clock(diff)} slower than your usual pace.` });
  }
  const s0 = streaks(before.sessions, today);
  const s1 = streaks(after.sessions, today);
  // The streak is told in its own sentence under the figures (streakLine), not as one more bullet.
  const streak = s1.current > s0.current || (!s0.readToday && s1.readToday) ? { current: s1.current, record: s1.current > s0.longest && s0.longest > 0, days: s1.days } : null;
  // How far the book moved and when it should be done are told at the top and in their own section, not as bullets.
  const progress = book.total_pages && book.shelf !== 'read' ? { from: percentOf(old.current_page, book.total_pages), to: percentOf(book.current_page, book.total_pages) } : null;
  const finish = progress ? finishEstimate(forecast(after, book, today)) : null;
  const g0 = goalStatus(before, today).pages;
  const g1 = goalStatus(after, today).pages;
  if (g1 && !g1.left && g0?.left) lines.push({ tone: 'good', text: `Tonight's ${g1.goal} page goal is done.` });
  const p0 = totals(before.sessions).pages;
  const p1 = totals(after.sessions).pages;
  const mark = PAGE_MARKS.filter((m) => p0 < m && p1 >= m).pop();
  if (mark) lines.push({ tone: 'record', text: `You passed ${count(mark)} pages logged.` });
  return { session, book, lines, streak, progress, finish };
}

/** The streak after a session, in words that read as a sentence: "3 nights in a row. Your longest yet." */
export function streakLine(s: { current: number; record: boolean }): string {
  if (s.record) return `${s.current} nights in a row. Your longest streak yet.`;
  if (s.current <= 1) return 'Night one of a new streak. Read tomorrow to make it two.';
  return `${s.current} nights in a row. Read tomorrow to make it ${s.current + 1}.`;
}

const TONE_ORDER = { record: 0, good: 1, bad: 1 } as const;
/** Recap lines in a steady order: records first, then faster or slower, then the rest. Ties keep their order. */
export const orderLines = (lines: RecapLine[]) => lines.map((l, i) => ({ l, i })).sort((a, b) => (a.l.tone ? TONE_ORDER[a.l.tone] : 2) - (b.l.tone ? TONE_ORDER[b.l.tone] : 2) || a.i - b.i).map((x) => x.l);

/** A year at a glance. */
export function yearReview(lib: Library, year: string) {
  const sessions = lib.sessions.filter((l) => l.date.startsWith(year));
  const finished = lib.books.filter((b) => b.shelf === 'read' && b.finished.startsWith(year)).sort((a, b) => a.finished.localeCompare(b.finished));
  const days = byDay(sessions);
  const months = Array.from({ length: 12 }, (_, i) => sum(sessions.filter((l) => Number(l.date.slice(5, 7)) === i + 1), (l) => l.pages));
  const perBook = new Map<Book, number>();
  const perAuthor = new Map<string, number>();
  const byId = new Map(lib.books.map((b) => [b.id, b]));
  for (const l of sessions) {
    const b = byId.get(l.book_id);
    if (!b) continue;
    perBook.set(b, (perBook.get(b) || 0) + l.pages);
    if (b.author) perAuthor.set(b.author, (perAuthor.get(b.author) || 0) + l.pages);
  }
  const top = <K>(map: Map<K, number>) => [...map.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  return {
    year,
    finished,
    months,
    ...totals(sessions),
    nights: days.size,
    longestStreak: streaks(sessions).longest,
    bigNight: top(days),
    topBook: top(perBook),
    topAuthor: top(perAuthor),
    records: records(sessions),
    hour: timeOfDay(sessions),
    best: finished.filter((b) => b.rating >= 4).sort((a, b) => b.rating - a.rating).slice(0, 3),
    quotes: lib.notes.filter((n) => n.kind === 'quote' && n.date.startsWith(year)).length,
  };
}

export const years = (lib: Library, today = dayOf()) =>
  [...new Set([today.slice(0, 4), ...lib.sessions.map((l) => l.date.slice(0, 4)), ...lib.books.filter((b) => b.finished).map((b) => b.finished.slice(0, 4))])]
    .sort()
    .reverse();
