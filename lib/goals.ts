// The yearly books goal, paced: what it takes from tonight, and how the recent pace compares.
// The words follow the data; with under a week of reading on record no pace is claimed.
import { addDays, daysBetween, shortDate } from './dates';
import { BOOKS_GOAL_MAX, PAGES_GOAL_MAX, type Library } from './types';

/** A goal nudged by the arrows: never below zero, never past its cap. */
export const stepGoal = (n: number, by: number, max = BOOKS_GOAL_MAX) => Math.max(0, Math.min(max, Math.round(n) + by));

/** What a typed goal box means: empty is no change, digits are a goal, and past the cap says so. */
export function typedGoal(text: string, max = BOOKS_GOAL_MAX): { value: number | null; over: boolean } {
  const digits = text.replace(/[^0-9]/g, '');
  if (!digits) return { value: null, over: false };
  const n = Number(digits);
  return n > max ? { value: max, over: true } : { value: n, over: false };
}

/** Pages a night move in fives on the arrows; typed numbers are kept as they are. */
export const PAGES_STEP = 5;
export const stepPages = (n: number, by: number) => stepGoal(by > 0 ? Math.floor(n / PAGES_STEP) * PAGES_STEP : Math.ceil(n / PAGES_STEP) * PAGES_STEP, by * PAGES_STEP, PAGES_GOAL_MAX);

/** The typical length of a book on these shelves (books of 50+ pages), or 320 with none. */
export function typicalLength(lib: Pick<Library, 'books'>) {
  const lengths = lib.books.filter((b) => b.total_pages >= 50).map((b) => b.total_pages);
  return lengths.length ? Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length) : 320;
}

export type PaceStatus = 'done' | 'ahead' | 'on' | 'behind' | 'early';

export type YearPace = {
  year: string;
  goal: number;
  done: number;
  left: number;
  /** Tonight through Dec 31. */
  nightsLeft: number;
  pagesLeft: number;
  /** Pages a night from tonight that finish the goal. */
  pagesNight: number;
  /** Pages a night over the last four weeks (or since reading began, if sooner); null under a week. */
  recent: number | null;
  /** Books an even pace would have finished by today. */
  expected: number;
  status: PaceStatus;
  words: string;
};

const WINDOW = 28;
const MIN_DAYS = 7;

export function yearPace(lib: Library, today: string): YearPace | null {
  const goal = lib.settings.goals.books_year;
  if (!goal) return null;
  const year = today.slice(0, 4);
  const done = lib.books.filter((b) => b.shelf === 'read' && b.finished.startsWith(year)).length;
  const left = Math.max(0, goal - done);
  const yearLength = daysBetween(`${year}-01-01`, `${year}-12-31`) + 1;
  const dayNo = daysBetween(`${year}-01-01`, today) + 1;
  const nightsLeft = Math.max(1, yearLength - dayNo + 1);
  const expected = (goal * dayNo) / yearLength;

  // The books in hand, furthest along first, finish next; the rest are books of a typical length.
  const inHand = lib.books
    .filter((b) => b.shelf === 'current' && b.total_pages > b.current_page)
    .sort((a, b) => b.current_page / b.total_pages - a.current_page / a.total_pages)
    .slice(0, left);
  const pagesLeft = inHand.reduce((n, b) => n + b.total_pages - b.current_page, 0) + (left - inHand.length) * typicalLength(lib);
  const pagesNight = left ? Math.ceil(pagesLeft / nightsLeft) : 0;

  const first = lib.sessions.reduce<string | null>((min, s) => (!min || s.date < min ? s.date : min), null);
  const span = first ? daysBetween(first, today) + 1 : 0;
  const window = Math.min(WINDOW, span);
  const since = addDays(today, -(window - 1));
  const recent = span >= MIN_DAYS ? lib.sessions.filter((s) => s.date >= since && s.date <= today).reduce((n, s) => n + s.pages, 0) / window : null;

  let status: PaceStatus;
  let words: string;
  if (!left) {
    status = 'done';
    words = `Goal reached: ${done} of ${goal} books.`;
  } else if (recent === null) {
    status = 'early';
    words = `About ${pagesNight} pages a night gets you there.`;
  } else if (recent >= pagesNight * 1.1) {
    status = 'ahead';
    words = `At your current pace you finish early, around ${shortDate(addDays(today, Math.ceil(pagesLeft / recent)))}.`;
  } else if (recent >= pagesNight * 0.9) {
    status = 'on';
    words = "You're right on track.";
  } else {
    status = 'behind';
    words = `About ${pagesNight} pages a night gets you there. Lately it has been ${Math.round(recent)} a night.`;
  }
  return { year, goal, done, left, nightsLeft, pagesLeft, pagesNight, recent, expected, status, words };
}
