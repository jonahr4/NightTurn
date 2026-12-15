// The first-run welcome: who sees it, what it saves, and the pretend timer it teaches with.
import { setGoals, setLapPages, setSetting } from './db/write';
import { transaction, type Db } from './db/driver';
import type { Library } from './types';

/** Shown once, to a new reader: never welcomed and nothing in the library yet. */
export const shouldWelcome = (lib: Library) => !lib.settings.welcomed && lib.books.length === 0 && lib.sessions.length === 0;

export type WelcomeChoices = { books_year: number; pages_day: number; lap_pages: number };

/** Finishing saves what was picked. Skipping passes null and changes nothing else. Either way it never shows again. */
export function finishWelcome(db: Db, choices: WelcomeChoices | null) {
  transaction(db, () => {
    if (choices) {
      setGoals(db, choices.books_year, choices.pages_day);
      setLapPages(db, choices.lap_pages);
    }
    setSetting(db, 'welcomed', true);
  });
}

export const BOOK_PRESETS = [6, 12, 24, 52];
export const BOOKS_MAX = 100;
/** 0 is "no goal". */
export const PAGE_PRESETS = [0, 10, 20, 30, 50];

/** Books a year, stepped and kept in range. */
export const stepBooks = (n: number, by: number) => Math.max(0, Math.min(BOOKS_MAX, n + by));

/** Days left in the calendar year, today included. Book goals are per calendar year. */
export function daysLeftInYear(today: string): number {
  const [y, m, d] = today.split('-').map(Number);
  return Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, m - 1, d)) / 86400000);
}

/** Late in the year a fresh book goal starts far behind, so the welcome suggests none. */
export const LATE = 60;
export const suggestedBooks = (today: string) => (daysLeftInYear(today) <= LATE ? 0 : 12);

/** What the goal works out to from today, in words. Never a number the reader did not choose. */
export function goalLine(books: number, pagesNight: number, today: string): string {
  const left = daysLeftInYear(today);
  const year = today.slice(0, 4);
  if (!books && !pagesNight) return left <= LATE ? `${year} is nearly over. Leave the book goal for January, or try pages a night.` : 'No goal is fine. The timer works the same.';
  const parts: string[] = [];
  if (books) parts.push(books === 1 ? 'one book this year' : `${books} books this year`);
  if (pagesNight) parts.push(`${pagesNight} pages a night`);
  let tail = '';
  if (books && left <= LATE) tail = `, with ${left} ${left === 1 ? 'day' : 'days'} of ${year} left`;
  else if (books) {
    const every = Math.round(left / books);
    tail = every <= 1 ? ', more than one a day from here' : `, about one every ${every === 7 ? 'week' : `${every} days`} from here`;
  }
  return `${parts.join(' and ')}${tail}.`.replace(/^./, (s) => s.toUpperCase());
}

/** The pretend timer runs fast so a lap fits in a few seconds: one real second is a minute. */
export const DEMO_SPEED = 60;

export type DemoLap = { n: number; from: number; to: number; seconds: number; delta: number | null };

/** A lap on the pretend timer, judged the way the real one is: against the average of the laps before it. */
export function demoLap(laps: DemoLap[], seconds: number, lapPages: number): DemoLap {
  const from = laps.length * lapPages + 1;
  const par = laps.length ? laps.reduce((t, l) => t + l.seconds, 0) / laps.length : null;
  return { n: laps.length + 1, from, to: from + lapPages - 1, seconds: Math.round(seconds), delta: par == null ? null : Math.round(seconds - par) };
}
