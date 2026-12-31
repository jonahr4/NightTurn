import type { ClockFaceName } from './clockFace';

export type Shelf = 'current' | 'want' | 'read';
export const SHELVES: Shelf[] = ['current', 'want', 'read'];
export const SHELF_NAMES: Record<Shelf, string> = { current: 'Reading', want: 'Want to Read', read: 'Read' };
/** The quick choices for pages per lap. Any whole number from LAP_MIN to LAP_MAX is allowed as a default. */
export const LAP_SIZES = [5, 10, 20];
export const LAP_MIN = 1;
export const LAP_MAX = 100;
/** The quick choices, plus the current size when it is a custom one, smallest first. */
export const lapChoices = (current: number) => (LAP_SIZES.includes(current) ? LAP_SIZES : [...LAP_SIZES, current].sort((a, b) => a - b));
/** Laps by percent, for a Kindle: the choices, and the one offered first. */
export const LAP_PERCENTS = [1, 3, 5];
export const DEFAULT_LAP_PERCENT = 3;
export type LapUnit = 'page' | 'percent';
/** A percent of the book in whole pages, never less than one. Needs a page count: 0 without one. */
export const percentPages = (percent: number, totalPages: number) => (totalPages > 0 ? Math.max(1, Math.round((percent / 100) * totalPages)) : 0);
/** The largest yearly book goal: the Goals pile and the year's shelf both draw one book per goal book. */
export const BOOKS_GOAL_MAX = 60;
export const PAGES_GOAL_MAX = 2000;
const goalNumber = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
/** A yearly goal and the year it was for. */
export type PastGoal = { year: number; books: number };
/**
 * `year` is the calendar year the books goal was set for. Goals saved before goals carried a year have
 * none (see goalYear in lib/goals.ts). `last` is the goal before this one, kept when a new year's is set.
 */
export type Goals = { books_year: number; pages_day: number; year?: number; last?: PastGoal };
export const isYear = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1950 && v <= 3000;
/** Goals as stored, made safe to draw: whole numbers, never negative, never past the caps. */
export const cleanGoals = (g: any): Goals => {
  const out: Goals = { books_year: goalNumber(g?.books_year, BOOKS_GOAL_MAX), pages_day: goalNumber(g?.pages_day, PAGES_GOAL_MAX) };
  if (out.books_year && isYear(g.year)) out.year = g.year;
  const last = goalNumber(g?.last?.books, BOOKS_GOAL_MAX);
  if (last && isYear(g.last.year)) out.last = { year: g.last.year, books: last };
  return out;
};

export type Series = { name: string; position: number | null };

/** The reader's record of a book from before the app: dates, days taken, scores. Kept exactly as imported. */
export type BookHistory = { [key: string]: unknown };

/** Catalogue facts about a book, plus its pre-app history. Every field is optional. */
export type BookMeta = {
  history?: BookHistory;
  work?: string;
  edition?: string;
  isbn?: string;
  year?: number;
  publisher?: string;
  description?: string;
  subjects?: string[];
  author_keys?: string[];
  rating?: number;
  ratings_count?: number;
  /** Who the rating and count above come from. Older records have none: those were Open Library's. */
  rating_source?: 'Open Library' | 'Google Books';
  series_key?: string;
  pages_estimated?: boolean;
  checked?: string;
  /** The reader picked this book's cover or edition: it shows `cover`, not the default every other book follows. */
  cover_chosen?: boolean;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  total_pages: number;
  current_page: number;
  shelf: Shelf;
  rating: number;
  /** '' | 'ol:<cover id>' | 'gb:<ISBN-13>' | 'gv:<Google volume id>' | 'ap:<Apple artwork path>' | 'file:<name in covers dir>' */
  cover: string;
  target_date: string;
  added: string;
  finished: string;
  series?: Series;
  meta?: BookMeta;
};

export type Split = { pages: number; seconds: number };

export type Session = {
  id: string;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  /** When the session was logged (ISO). */
  at: string;
  book_id: string;
  pages: number;
  start_page: number | null;
  end_page: number | null;
  /** null when logged by hand without a time. */
  seconds: number | null;
  /** Seconds per page, derived. */
  pace: number | null;
  splits?: Split[];
};

export type NoteKind = 'note' | 'quote';
export type Note = {
  id: string;
  book_id: string;
  session_id?: string;
  kind: NoteKind;
  text: string;
  page: number | null;
  at: string;
  date: string;
};

export type Settings = {
  lap_pages: number;
  /** How the last timer measured its laps. Missing means pages. */
  lap_unit?: LapUnit;
  /** The last percent chosen for a lap. */
  lap_percent?: number;
  goals: Goals;
  /** The year the new-year goal sheet last opened by itself, so it does that once a year. */
  goal_asked?: number;
  /** `off` keeps the figures but hides every comparison with them. `auto`: filled in when a new year's goal was set, not typed by the reader. */
  benchmark?: { year: number; books: number; off?: boolean; auto?: boolean };
  theme: ThemeName;
  /** The typeface. Missing means Classic. */
  font?: FontName;
  /** How the timer draws the running lap. Missing means Original. */
  clock_face?: ClockFaceName;
  /** Keep the screen on while the timer runs. Missing means yes. */
  awake?: boolean;
  /** Show the running lap as a Live Activity on iPhone and iPad. Missing means yes. */
  live_activity?: boolean;
  /** Only used when theme is 'custom'. */
  custom?: CustomLook;
  /** When the last full backup was exported (ISO), and a reminder snoozed until (day). */
  backup?: { last: string; snoozed: string };
  /** Sessions the reader checked and said are right, so the outlier check leaves them be. */
  outliers_ok?: string[];
  /** The first-run welcome was finished or skipped. */
  welcomed?: boolean;
  /** Overlapping session pairs the reader looked at and kept as both ("a|b", ids sorted). */
  overlaps_ok?: string[];
};

export type FontName = 'classic' | 'book' | 'georgia' | 'palatino' | 'modern' | 'mono';
export const FONT_NAMES: FontName[] = ['classic', 'book', 'georgia', 'palatino', 'modern', 'mono'];
export type BaseTheme = 'night' | 'ember' | 'paper';
/** What the device itself is set to. */
export type Scheme = 'light' | 'dark';
/** `system` is Paper or Night, whichever matches the device. */
export type ThemeName = BaseTheme | 'custom' | 'system';
export const THEMES: ThemeName[] = ['system', 'night', 'ember', 'paper', 'custom'];
export type AccentName = 'orange' | 'amber' | 'rose' | 'sage' | 'blue' | 'violet';
export type TextStrength = 'soft' | 'standard' | 'bright';
export type CustomLook = { base: BaseTheme; accent: AccentName; text: TextStrength };

export type Library = {
  books: Book[];
  /** Oldest first. */
  sessions: Session[];
  notes: Note[];
  hidden: string[];
  settings: Settings;
};

export const DEFAULT_SETTINGS: Settings = { lap_pages: 10, goals: { books_year: 0, pages_day: 0 }, theme: 'night' };
