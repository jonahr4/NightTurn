// The first-run welcome: who sees it, what finishing and skipping save, and the pretend lap.
import { describe, expect, test } from '@jest/globals';
import { addBook } from '../lib/db/write';
import { readLibrary } from '../lib/db/read';
import { importLibrary } from '../lib/db/import';
import { DEFAULT_SETTINGS } from '../lib/types';
import { daysLeftInYear, demoLap, finishWelcome, goalLine, shouldWelcome, stepBooks, suggestedBooks } from '../lib/welcome';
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

describe('the goal step', () => {
  test('books step within 0 and 100', () => {
    expect(stepBooks(0, -1)).toBe(0);
    expect(stepBooks(12, 1)).toBe(13);
    expect(stepBooks(100, 1)).toBe(100);
  });

  test('the line under it says what the goal means from today, in plain words', () => {
    const spring = '2027-03-01';
    expect(goalLine(0, 0, spring)).toBe('No goal is fine. The timer works the same.');
    expect(goalLine(52, 0, '2027-01-01')).toBe('52 books this year, about one every week from here.');
    expect(goalLine(12, 20, spring)).toBe('12 books this year and 20 pages a night, about one every 26 days from here.');
    expect(goalLine(1, 0, spring)).toBe('One book this year, about one every 306 days from here.');
    expect(goalLine(0, 10, spring)).toBe('10 pages a night.');
    expect(goalLine(400, 0, spring)).toBe('400 books this year, more than one a day from here.');
  });

  test('late in the year it does not pretend a fresh book goal is on pace', () => {
    const dec = '2026-12-15';
    expect(daysLeftInYear(dec)).toBe(17);
    expect(suggestedBooks(dec)).toBe(0);
    expect(suggestedBooks('2027-03-01')).toBe(12);
    expect(goalLine(0, 0, dec)).toBe('2026 is nearly over. Leave the book goal for January, or try pages a night.');
    expect(goalLine(24, 0, dec)).toBe('24 books this year, with 17 days of 2026 left.');
    expect(goalLine(0, 20, dec)).toBe('20 pages a night.');
  });

  test('days left counts today and handles leap years', () => {
    expect(daysLeftInYear('2027-01-01')).toBe(365);
    expect(daysLeftInYear('2028-01-01')).toBe(366);
    expect(daysLeftInYear('2027-12-31')).toBe(1);
  });
});

describe('the pretend lap', () => {
  test('the first lap sets the pace; later ones are judged against the average before them', () => {
    const one = demoLap([], 360, 10);
    expect(one).toEqual({ n: 1, from: 1, to: 10, seconds: 360, delta: null });
    const two = demoLap([one], 330, 10);
    expect(two).toEqual({ n: 2, from: 11, to: 20, seconds: 330, delta: -30 });
    const three = demoLap([one, two], 400, 10);
    expect(three.delta).toBe(55);
    expect(three.from).toBe(21);
  });

  test('page numbers follow the lap size', () => {
    expect(demoLap([demoLap([], 200, 5)], 210, 5)).toMatchObject({ from: 6, to: 10 });
  });
});
