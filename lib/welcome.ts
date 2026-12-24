// The first-run welcome: who sees it, what it saves, the goal dial's arithmetic, and the
// covers on its last page.
import { setGoals, setLapPages, setSetting } from './db/write';
import { transaction, type Db } from './db/driver';
import { plural } from './format';
import type { Library } from './types';

/** Shown once, to a new reader: never welcomed and nothing in the library yet. */
export const shouldWelcome = (lib: Library) => !lib.settings.welcomed && lib.books.length === 0 && lib.sessions.length === 0;

/** Lap size is no longer asked in the welcome, so it is optional; left out, the setting stays as it is. */
export type WelcomeChoices = { books_year: number; pages_day: number; lap_pages?: number };

/** Finishing saves what was picked. Skipping passes null and changes nothing else. Either way it never shows again. */
export function finishWelcome(db: Db, choices: WelcomeChoices | null) {
  transaction(db, () => {
    if (choices) {
      setGoals(db, choices.books_year, choices.pages_day);
      if (choices.lap_pages != null) setLapPages(db, choices.lap_pages);
    }
    setSetting(db, 'welcomed', true);
  });
}

/** Typed goals go this high. The dial itself tops out lower, like a gauge with a red line. */
export const BOOKS_MAX = 100;
export const DIAL_MAX = 60;
/** The dial sweeps 270 degrees, open at the bottom like a speedometer. Angles are clockwise from 12 o'clock. */
export const DIAL_SWEEP = 270;
const START = -DIAL_SWEEP / 2;

/** Books a year, kept in range. */
export const clampBooks = (n: number) => Math.max(0, Math.min(BOOKS_MAX, Math.round(n || 0)));

/** What someone typed into the middle of the dial, as a goal. Digits only; anything else is no goal. */
export const typedBooks = (text: string) => clampBooks(Number(String(text).replace(/\D/g, '').slice(0, 3)));

/** Where on the dial a goal sits. Past the dial's top it pegs at the end. */
export function dialAngle(books: number): number {
  'worklet';
  return START + (DIAL_SWEEP * Math.max(0, Math.min(DIAL_MAX, books))) / DIAL_MAX;
}

/** The angle of a touch at (x, y), clockwise from 12 o'clock, for a dial centred at (cx, cy). */
export function touchAngle(x: number, y: number, cx: number, cy: number): number {
  'worklet';
  return (Math.atan2(x - cx, cy - y) * 180) / Math.PI;
}

/**
 * The goal under a finger at this angle. In the gap at the bottom it holds whichever end the
 * finger came from, so dragging past the top never flips the goal to zero.
 */
export function dialBooks(angle: number, prev: number): number {
  'worklet';
  if (angle < START || angle > -START) return prev >= DIAL_MAX / 2 ? Math.max(prev, DIAL_MAX) : 0;
  const n = Math.round(((angle - START) / DIAL_SWEEP) * DIAL_MAX);
  // Typed goals above the dial stay put until the finger comes back down the dial.
  return n === DIAL_MAX && prev > DIAL_MAX ? prev : n;
}

/**
 * Where the dial's thumb sits under a finger at this angle, in books but not rounded, so it
 * glides with the finger between whole books. The gap at the bottom holds an end, like dialBooks.
 */
export function dialExact(angle: number, prev: number): number {
  'worklet';
  if (angle < START || angle > -START) return prev >= DIAL_MAX / 2 ? DIAL_MAX : 0;
  return ((angle - START) / DIAL_SWEEP) * DIAL_MAX;
}

/**
 * The goals page's two questions. Each stays on one line: the pages question is the short form
 * everywhere (the long one wrapped on a 390pt iPhone, PR #32 round 4), and the books question
 * drops to its short form on phones narrower than 390pt or shorter than 760pt, where the long one
 * (about 346pt in the 16pt system font, inside 20pt margins) would wrap or crowd the page.
 */
export const PAGES_QUESTION = 'How many pages a night?';
export function booksQuestion(width: number, height: number): string {
  return width < 390 || height < 760 ? 'How many books this year?' : 'How many books do you want to read this year?';
}

/** Pages a night, set on a ruler in steps of five. 0 is "no goal". */
export const PAGES_MAX = 100;
export const PAGES_STEP = 5;
export const pagesAt = (fraction: number) => {
  'worklet';
  return Math.round((Math.max(0, Math.min(1, fraction)) * PAGES_MAX) / PAGES_STEP) * PAGES_STEP;
};
export const stepPages = (n: number, by: number) => Math.max(0, Math.min(PAGES_MAX, n + by * PAGES_STEP));

/** Days left in the calendar year, today included. Book goals are per calendar year. */
export function daysLeftInYear(today: string): number {
  const [y, m, d] = today.split('-').map(Number);
  return Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, m - 1, d)) / 86400000);
}

/** Late in the year a fresh book goal starts far behind, so the welcome suggests none. */
export const LATE = 60;
export const suggestedBooks = (today: string) => (daysLeftInYear(today) <= LATE ? 0 : 12);

export type Fact = { kind: 'books' | 'pages' | 'none'; big: string; small: string };

/** "2 weeks", "10 days", "day". */
function every(days: number): string {
  if (days <= 1) return 'day';
  const weeks = days / 7;
  if (days >= 14 && Math.abs(weeks - Math.round(weeks)) < 0.15) return `${Math.round(weeks)} weeks`;
  if (days === 7) return 'week';
  return `${days} days`;
}

/**
 * What the goal works out to, as at most two short tiles rather than a sentence: a big figure
 * and a few words under it. Never a number the reader did not choose.
 */
export function goalFacts(books: number, pagesNight: number, today: string): Fact[] {
  const left = daysLeftInYear(today);
  const year = today.slice(0, 4);
  const out: Fact[] = [];
  if (books) {
    if (left <= LATE) out.push({ kind: 'books', big: plural(left, 'day'), small: `left in ${year}` });
    else if (books >= left) out.push({ kind: 'books', big: `${Math.round((books / left) * 10) / 10}`, small: 'books a day' });
    else out.push({ kind: 'books', big: `1 every ${every(Math.round(left / books))}`, small: 'to stay on pace' });
  }
  if (pagesNight) out.push({ kind: 'pages', big: (pagesNight * left).toLocaleString('en-US'), small: 'pages by Dec 31' });
  if (!out.length) out.push({ kind: 'none', big: left <= LATE ? `${year} is nearly over` : 'No goal yet', small: left <= LATE ? 'try pages a night' : 'the timer works the same' });
  return out;
}

/**
 * Well-known books for the wall of covers behind the last page, by their Open Library cover id.
 * Fetched like any catalogue cover; offline each falls back to a clothbound stand-in with its title.
 */
export const WALL_BOOKS: { title: string; cover: string }[] = [
  ['Dune', 11481354], ['The Hunger Games', 12646537], ['The Hobbit', 14627509], ['1984', 9267242],
  ['Pride and Prejudice', 14348537], ['To Kill a Mockingbird', 14351077], ["Harry Potter and the Philosopher's Stone", 15155833], ['A Game of Thrones', 9269962],
  ['Sapiens', 8634250], ['The Silent Patient', 9407338], ['The Seven Husbands of Evelyn Hugo', 8354226], ['The Song of Achilles', 7098465],
  ['Fahrenheit 451', 12993656], ['The Shining', 12376585], ['Animal Farm', 11261770], ['The Lightning Thief', 7239831],
  ['The Fault in Our Stars', 7418786], ['A Court of Thorns and Roses', 15254465], ['Verity', 8747160], ['Red, White & Royal Blue', 9171544],
  ['The Da Vinci Code', 9255229], ["Charlotte's Web", 8461797], ['Twilight', 12641977], ['The Love Hypothesis', 10601402],
].map(([title, id]) => ({ title: String(title), cover: `ol:${id}` }));

/** Deal the wall into columns, each starting somewhere different so no two rows line up. */
export function wallColumns<T>(items: T[], columns: number): T[][] {
  const cols: T[][] = Array.from({ length: columns }, () => []);
  items.forEach((item, i) => cols[i % columns].push(item));
  return cols.map((col, k) => [...col.slice(k % col.length), ...col.slice(0, k % col.length)]);
}
