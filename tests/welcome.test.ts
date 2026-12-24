// The first-run welcome: who sees it, what finishing and skipping save, the goal dial, and the cover wall.
import { describe, expect, test } from '@jest/globals';
import { addBook } from '../lib/db/write';
import { readLibrary } from '../lib/db/read';
import { importLibrary } from '../lib/db/import';
import { DEFAULT_SETTINGS } from '../lib/types';
import {
  clampBooks,
  daysLeftInYear,
  DIAL_MAX,
  dialAngle,
  booksQuestion,
  dialBooks,
  dialExact,
  finishWelcome,
  goalFacts,
  pagesAt,
  shouldWelcome,
  stepPages,
  suggestedBooks,
  touchAngle,
  typedBooks,
  WALL_BOOKS,
  wallColumns,
  PAGES_QUESTION,
} from '../lib/welcome';
import { memoryDb, seed } from './sqlite';

describe('who is welcomed', () => {
  test('a new reader with an empty library is', () => {
    expect(shouldWelcome(readLibrary(memoryDb()))).toBe(true);
  });

  test('a reader who already has books or sessions is not, so upgrading never shows it', () => {
    const db = memoryDb();
    importLibrary(db, seed());
    expect(shouldWelcome(readLibrary(db))).toBe(false);

    const fresh = memoryDb();
    addBook(fresh, { id: 'b-new', title: 'Piranesi', author: 'Susanna Clarke', total_pages: 272, shelf: 'current' });
    expect(shouldWelcome(readLibrary(fresh))).toBe(false);
  });

  test('skipping marks it done and saves nothing else', () => {
    const db = memoryDb();
    finishWelcome(db, null);
    const s = readLibrary(db).settings;
    expect(s.welcomed).toBe(true);
    expect(s.goals).toEqual(DEFAULT_SETTINGS.goals);
    expect(s.lap_pages).toBe(DEFAULT_SETTINGS.lap_pages);
    expect(shouldWelcome(readLibrary(db))).toBe(false);
  });

  test('finishing saves the goals and lap size into the same settings the app reads', () => {
    const db = memoryDb();
    finishWelcome(db, { books_year: 24, pages_day: 30, lap_pages: 20 });
    const s = readLibrary(db).settings;
    expect(s).toMatchObject({ welcomed: true, goals: { books_year: 24, pages_day: 30 }, lap_pages: 20 });
  });

  test('the welcome no longer asks the lap size, so finishing leaves it alone', () => {
    const db = memoryDb();
    finishWelcome(db, { books_year: 12, pages_day: 20 });
    const s = readLibrary(db).settings;
    expect(s).toMatchObject({ welcomed: true, goals: { books_year: 12, pages_day: 20 }, lap_pages: DEFAULT_SETTINGS.lap_pages });
  });

  test('"no goal" saves zeros, which the app reads as no goal', () => {
    const db = memoryDb();
    finishWelcome(db, { books_year: 0, pages_day: 0, lap_pages: 10 });
    expect(readLibrary(db).settings.goals).toEqual({ books_year: 0, pages_day: 0 });
  });

  test('a bad choice is refused whole: nothing saved and still not welcomed', () => {
    const db = memoryDb();
    expect(() => finishWelcome(db, { books_year: 12, pages_day: 20, lap_pages: 0 })).toThrow();
    const s = readLibrary(db).settings;
    expect(s.welcomed).toBeUndefined();
    expect(s.goals).toEqual(DEFAULT_SETTINGS.goals);
  });

  test('an unrelated or malformed flag does not count as welcomed', () => {
    const db = memoryDb();
    db.runSync("INSERT INTO settings (key, value) VALUES ('welcomed', '\"yes\"')", []);
    expect(readLibrary(db).settings.welcomed).toBeUndefined();
  });
});

describe('the books dial', () => {
  test('goals stay within 0 and 100, typed or dialled', () => {
    expect(clampBooks(-3)).toBe(0);
    expect(clampBooks(12.4)).toBe(12);
    expect(clampBooks(400)).toBe(100);
    expect(typedBooks('24')).toBe(24);
    expect(typedBooks('')).toBe(0);
    expect(typedBooks('1,000')).toBe(100);
    expect(typedBooks('7 books')).toBe(7);
  });

  test('the dial sweeps 270 degrees, open at the bottom, and pegs past its top', () => {
    expect(dialAngle(0)).toBe(-135);
    expect(dialAngle(DIAL_MAX / 2)).toBe(0);
    expect(dialAngle(DIAL_MAX)).toBe(135);
    expect(dialAngle(90)).toBe(135);
  });

  test('a touch reads as an angle clockwise from 12 o\'clock', () => {
    expect(touchAngle(100, 0, 100, 100)).toBeCloseTo(0);
    expect(touchAngle(200, 100, 100, 100)).toBeCloseTo(90);
    expect(touchAngle(0, 100, 100, 100)).toBeCloseTo(-90);
    expect(Math.abs(touchAngle(100, 200, 100, 100))).toBeCloseTo(180);
  });

  test('the angle under a finger is a whole number of books', () => {
    expect(dialBooks(-135, 10)).toBe(0);
    expect(dialBooks(0, 10)).toBe(DIAL_MAX / 2);
    expect(dialBooks(135, 10)).toBe(DIAL_MAX);
    expect(dialBooks(dialAngle(12) + 1, 0)).toBe(12);
  });

  test('dragging into the gap at the bottom holds the end it came from, never flipping max to zero', () => {
    expect(dialBooks(170, 55)).toBe(DIAL_MAX);
    expect(dialBooks(-170, 55)).toBe(DIAL_MAX);
    expect(dialBooks(170, 4)).toBe(0);
    expect(dialBooks(-170, 4)).toBe(0);
  });

  test('a typed goal above the dial survives a touch at the top, but not a move back down', () => {
    expect(dialBooks(135, 80)).toBe(80);
    expect(dialBooks(170, 80)).toBe(80);
    expect(dialBooks(dialAngle(40), 80)).toBe(40);
  });
});

describe('pages a night', () => {
  test('the ruler moves in fives from 0 to 100', () => {
    expect(pagesAt(0)).toBe(0);
    expect(pagesAt(0.2)).toBe(20);
    expect(pagesAt(0.23)).toBe(25);
    expect(pagesAt(1.4)).toBe(100);
    expect(pagesAt(-1)).toBe(0);
    expect(stepPages(20, 1)).toBe(25);
    expect(stepPages(0, -1)).toBe(0);
    expect(stepPages(100, 1)).toBe(100);
  });
});

describe('what the goal works out to', () => {
  const spring = '2027-03-01';

  test('a short tile or two instead of a sentence', () => {
    expect(goalFacts(0, 0, spring)).toEqual([{ kind: 'none', big: 'No goal yet', small: 'the timer works the same' }]);
    expect(goalFacts(52, 0, '2027-01-01')).toEqual([{ kind: 'books', big: '1 every week', small: 'to stay on pace' }]);
    expect(goalFacts(12, 20, spring)).toEqual([
      { kind: 'books', big: '1 every 26 days', small: 'to stay on pace' },
      { kind: 'pages', big: '6,120', small: 'pages by Dec 31' },
    ]);
    expect(goalFacts(26, 0, '2027-01-01')[0].big).toBe('1 every 2 weeks');
    expect(goalFacts(0, 10, spring)).toEqual([{ kind: 'pages', big: '3,060', small: 'pages by Dec 31' }]);
  });

  test('a goal of more than a book a day says so plainly', () => {
    expect(goalFacts(100, 0, '2027-11-01')).toEqual([{ kind: 'books', big: '1.6', small: 'books a day' }]);
  });

  test('late in the year it does not pretend a fresh book goal is on pace', () => {
    const dec = '2026-12-15';
    expect(daysLeftInYear(dec)).toBe(17);
    expect(suggestedBooks(dec)).toBe(0);
    expect(suggestedBooks(spring)).toBe(12);
    expect(goalFacts(0, 0, dec)).toEqual([{ kind: 'none', big: '2026 is nearly over', small: 'try pages a night' }]);
    expect(goalFacts(24, 0, dec)).toEqual([{ kind: 'books', big: '17 days', small: 'left in 2026' }]);
    expect(goalFacts(0, 20, dec)).toEqual([{ kind: 'pages', big: '340', small: 'pages by Dec 31' }]);
  });

  test('days left counts today and handles leap years', () => {
    expect(daysLeftInYear('2027-01-01')).toBe(365);
    expect(daysLeftInYear('2028-01-01')).toBe(366);
    expect(daysLeftInYear('2027-12-31')).toBe(1);
  });
});

describe('the wall of covers', () => {
  test('every cover is a catalogue cover, so it loads like any other and falls back offline', () => {
    expect(WALL_BOOKS.length).toBeGreaterThanOrEqual(20);
    for (const b of WALL_BOOKS) expect(b.cover).toMatch(/^ol:\d+$/);
    expect(new Set(WALL_BOOKS.map((b) => b.cover)).size).toBe(WALL_BOOKS.length);
  });

  test('columns share the books out evenly and start at different places', () => {
    const cols = wallColumns(WALL_BOOKS, 4);
    expect(cols.flat().length).toBe(WALL_BOOKS.length);
    expect(new Set(cols.flat().map((b) => b.cover)).size).toBe(WALL_BOOKS.length);
    expect(cols.map((c) => c.length)).toEqual([6, 6, 6, 6]);
    expect(wallColumns([1, 2, 3, 4, 5, 6, 7, 8], 2)).toEqual([[1, 3, 5, 7], [4, 6, 8, 2]]);
  });
  test('the thumb sits exactly under the finger between whole books, and rounds to the goal', () => {
    expect(dialExact(dialAngle(12.4), 0)).toBeCloseTo(12.4);
    expect(dialExact(-135, 30)).toBe(0);
    expect(dialExact(135, 30)).toBe(DIAL_MAX);
    for (let a = -135; a <= 135; a += 0.7) expect(Math.round(dialExact(a, 10))).toBe(dialBooks(a, 10));
  });

  test('in the gap the thumb holds the same end the goal does', () => {
    expect(dialExact(170, 55)).toBe(DIAL_MAX);
    expect(dialExact(-170, 4)).toBe(0);
  });

  test('a drag round the rim moves the thumb every frame but tells React once per book', () => {
    // What the gesture does on the UI thread for each touch event, as in BooksDial's follow().
    const mid = 150;
    let held = 0;
    const commits: number[] = [];
    const thumbs: number[] = [];
    for (let deg = -130; deg <= 130; deg += 1.5) {
      const r = mid - 13;
      const x = mid + r * Math.sin((deg * Math.PI) / 180);
      const y = mid - r * Math.cos((deg * Math.PI) / 180);
      const angle = touchAngle(x, y, mid, mid);
      thumbs.push(dialExact(angle, held));
      const n = dialBooks(angle, held);
      if (n !== held) {
        held = n;
        commits.push(n);
      }
    }
    // The thumb never lags: it is within a hair of the finger's own angle at every event.
    thumbs.forEach((t, k) => expect(dialAngle(t)).toBeCloseTo(-130 + k * 1.5, 6));
    // React hears each whole book at most once, in order, and ends where the finger stopped.
    expect(commits).toEqual([...new Set(commits)].sort((p, q) => p - q));
    expect(held).toBe(dialBooks(130, 0));
    expect(commits.length).toBeLessThanOrEqual(DIAL_MAX);
  });

  test('the goal questions fit on one line on a phone', () => {
    expect(PAGES_QUESTION).toBe('How many pages a night?');
    expect(booksQuestion(390, 844)).toBe('How many books do you want to read this year?');
    expect(booksQuestion(430, 932)).toBe('How many books do you want to read this year?');
    expect(booksQuestion(375, 812)).toBe('How many books this year?');
    expect(booksQuestion(375, 667)).toBe('How many books this year?');
  });
});
