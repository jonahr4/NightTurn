// Badges: the milestones already passed (trends.earned), drawn as medals, each with the story behind
// it. Every line is worked out from the sessions on record; nothing is guessed.
import { longDate, weekdayName } from './dates';
import { count, duration, paceText, plural } from './format';
import { isTimed, streaks, totals } from './stats';
import { earned, HOUR_MARKS, PAGE_MARKS, STREAK_MARKS, type BadgeKind, type Earned } from './trends';
import type { Library } from './types';

const TIERS: Partial<Record<BadgeKind, number[]>> = {
  pages: PAGE_MARKS,
  hours: HOUR_MARKS,
  streak: STREAK_MARKS,
};

/** What is printed on the medal: a short figure and the word under it. */
export function badgeFace(b: Earned): { figure: string; unit: string } {
  switch (b.kind) {
    case 'pages':
      return {
        figure: b.value >= 10000 ? `${b.value / 1000}k` : count(b.value),
        unit: 'pages',
      };
    case 'hours':
      return {
        figure: `${b.value}h`,
        unit: b.value === 1 ? 'hour timed' : 'hours timed',
      };
    case 'streak':
      return { figure: String(b.value), unit: 'nights in a row' };
    case 'first':
      return { figure: '1st', unit: 'session' };
    case 'finished':
      return { figure: '', unit: 'finished' };
  }
}

/** The short name under a medal in the grid. */
export function badgeLabel(b: Earned) {
  switch (b.kind) {
    case 'pages':
      return `${count(b.value)} pages`;
    case 'hours':
      return `${plural(b.value, 'hour')} timed`;
    case 'streak':
      return `${b.value} nights in a row`;
    case 'first':
      return 'First session';
    case 'finished':
      return b.text.replace(/^Finished /, '');
  }
}

export type BadgeStory = {
  badge: Earned;
  /** "Earned Saturday, Dec 5, 2026". */
  when: string;
  lines: string[];
  /** Where this badge sits in its ladder, for page, hour and streak badges. */
  ladder: {
    earned: number;
    total: number;
    marks: number[];
    reached: number;
  } | null;
  /** The next badge of the same kind, and how far along you are towards it. */
  next: { text: string; left: string; pct: number } | null;
  bookId: string | null;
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
  const lines: string[] = [];
  let next: BadgeStory['next'] = null;

  const ladderOf = (kind: BadgeKind, reached: number) => {
    const marks = TIERS[kind]!;
    return {
      earned: all.filter((b) => b.kind === kind).length,
      total: marks.length,
      marks,
      reached,
    };
  };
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
      next = nextOf(
        STREAK_MARKS,
        s.current,
        (m) => `${m} nights in a row`,
        (n) => `${plural(n, 'more night')} in a row`,
      );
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

  return {
    badge,
    when: `Earned ${weekdayName(badge.date)}, ${longDate(badge.date)}`,
    lines,
    ladder: TIERS[badge.kind] ? ladderOf(badge.kind, badge.value) : null,
    next,
    bookId: book ? book.id : null,
  };
}
