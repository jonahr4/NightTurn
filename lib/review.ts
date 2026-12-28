// When the app may ask for an App Store review: only after a good moment, three times at most,
// months apart, and never once the reader says stop. Pure rules plus one row kept on this device.
// Apple never says whether its prompt was shown, answered or dismissed, so every ask counts as one
// that was turned down.
import { daysBetween } from './dates';
import type { Db } from './db/driver';
import { outliers } from './outliers';
import { averagePace } from './stats';
import { getState, setState } from './sync/clock';
import type { Library } from './types';

export const MAX_ASKS = 3;
/** Days between asks. */
export const ASK_GAP = 120;
/**
 * No ask this many days after the first. Apple keeps quiet for a year after someone reviews, so
 * ending here means a reader who reviewed is never prompted again.
 */
export const ASK_WINDOW = 365;
/** Sessions logged before this one, so a new reader is left alone. */
export const MIN_SESSIONS = 5;
/** Seconds ahead of the usual pace, over the whole session, that count as beating it. */
export const BEAT_BY = 60;

/** The days (YYYY-MM-DD) an ask was made, oldest first, and whether the reader said stop. */
export type Asks = { days: string[]; stopped: boolean };

// sync_state never syncs or exports, unlike the settings table.
const KEY = 'review_asks';

export function readAsks(db: Db): Asks {
  const saved = getState(db, KEY);
  if (!saved) return { days: [], stopped: false };
  try {
    const { days, stopped } = JSON.parse(saved);
    if (Array.isArray(days) && typeof stopped === 'boolean') return { days, stopped };
  } catch {
    /* fall through */
  }
  // Unreadable: stay quiet rather than start counting again.
  return { days: [], stopped: true };
}

const save = (db: Db, asks: Asks) => setState(db, KEY, JSON.stringify(asks));

export const recordAsk = (db: Db, today: string) => {
  const asks = readAsks(db);
  save(db, { ...asks, days: [...asks.days, today] });
};

/** "Don't ask me again" in Settings. Switching it back off keeps the count. */
export const setStopped = (db: Db, stopped: boolean) => save(db, { ...readAsks(db), stopped });

export function mayAsk({ days, stopped }: Asks, today: string): boolean {
  if (stopped || days.length >= MAX_ASKS) return false;
  if (!days.length) return true;
  return daysBetween(days[days.length - 1], today) >= ASK_GAP && daysBetween(days[0], today) < ASK_WINDOW;
}

/**
 * Whether the session just logged was a good moment: it finished a book or clearly beat the usual
 * pace. Never one slower than usual, one that looks mislogged, or a book rated one or two stars.
 */
export function goodMoment(before: Library, after: Library, sessionId: string): boolean {
  const session = after.sessions.find((s) => s.id === sessionId);
  const book = after.books.find((b) => b.id === session?.book_id);
  if (!session || !book || before.sessions.length < MIN_SESSIONS) return false;
  if (outliers(after.sessions).some((f) => f.session.id === sessionId)) return false;
  const usual = averagePace(before.sessions);
  const ahead = session.pace && usual ? Math.round((usual - session.pace) * session.pages) : 0;
  if (ahead < 0 || (book.rating > 0 && book.rating <= 2)) return false;
  const finished = book.shelf === 'read' && before.books.find((b) => b.id === book.id)?.shelf !== 'read';
  return finished || ahead >= BEAT_BY;
}
