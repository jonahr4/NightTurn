export type Shelf = 'current' | 'want' | 'read';
export const SHELVES: Shelf[] = ['current', 'want', 'read'];
export const SHELF_NAMES: Record<Shelf, string> = { current: 'Reading', want: 'Want to Read', read: 'Read' };
export const LAP_SIZES = [5, 10, 20];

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
  series_key?: string;
  pages_estimated?: boolean;
  checked?: string;
};

export type Book = {
  id: string;
  title: string;
  author: string;
  total_pages: number;
  current_page: number;
  shelf: Shelf;
  rating: number;
  /** '' | 'ol:<cover id>' | 'file:<name in covers dir>' */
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
  goals: { books_year: number; pages_day: number };
  benchmark?: { year: number; books: number };
  theme: ThemeName;
  /** Only used when theme is 'custom'. */
  custom?: CustomLook;
  /** When the last full backup was exported (ISO), and a reminder snoozed until (day). */
  backup?: { last: string; snoozed: string };
};

export type BaseTheme = 'night' | 'ember' | 'paper';
export type ThemeName = BaseTheme | 'custom';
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
