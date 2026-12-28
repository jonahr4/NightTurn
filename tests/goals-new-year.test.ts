// The books goal is for one calendar year. When the year turns, last year's goal is not this year's:
// the app asks for a new one, starting from the old number, and keeps last year to compare with.
import { afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { pastGoal, pastGoalLine, shouldAskGoal, yearPace } from '../lib/goals';
import { goalStatus, insights } from '../lib/insights';
import { booksByYear, comeback } from '../lib/trends';
import { cleanGoals, type Settings } from '../lib/types';
import { memoryDb } from './sqlite';

const DEC = '2026-12-30';
const JAN = '2027-01-02';

const read = (db: ReturnType<typeof memoryDb>, id: string, finished: string) =>
  W.addBook(db, { id, title: id, author: 'A', total_pages: 300, shelf: 'read', finished, added: '2026-01-01' });

/** Three books read in 2026 and a goal of 24 set that year. */
function december() {
  const db = memoryDb();
  for (const [id, day] of [['a', '2026-02-01'], ['b', '2026-06-01'], ['c', '2026-12-28'], ['old', '2025-05-05']]) read(db, id, day);
  W.setGoals(db, 24, 20, 2026);
  return db;
}
const goalsOf = (db: ReturnType<typeof memoryDb>) => readLibrary(db).settings.goals;

describe('the year turns with a goal set the year before', () => {
  test('in December it is the current goal, and nothing is asked', () => {
    const lib = readLibrary(december());
    expect(pastGoal(lib.settings.goals, 2026)).toBeNull();
    expect(shouldAskGoal(lib, '2026-12-31', false)).toBe(false);
    expect(yearPace(lib, DEC)).toMatchObject({ year: '2026', goal: 24, done: 3 });
  });

  test('on Jan 1 it is last year’s goal: no pace, no status, no "on pace" line for the new year', () => {
    const lib = readLibrary(december());
    expect(pastGoal(lib.settings.goals, 2027)).toEqual({ year: 2026, books: 24 });
    expect(yearPace(lib, '2027-01-01')).toBeNull();
    expect(goalStatus(lib, '2027-01-01').books).toBeUndefined();
    const lines = insights(lib, undefined, '2027-01-01');
    expect(lines.find((l) => l.kind === 'This year')).toBeUndefined();
    expect(lines.find((l) => l.kind === 'New year')).toEqual({ kind: 'New year', text: 'Set your 2027 goal. Your 2026 goal was 24 books. You read 3.', go: { to: 'goals' } });
  });

  test('pages a night is not yearly and carries on', () => {
    expect(goalStatus(readLibrary(december()), JAN).pages).toMatchObject({ goal: 20 });
  });

  test('a goal saved by 1.0.0, with no year on it, was for 2026', () => {
    const db = memoryDb();
    W.setSetting(db, 'goals', { books_year: 12, pages_day: 0 });
    expect(yearPace(readLibrary(db), DEC)).toMatchObject({ goal: 12 });
    expect(pastGoal(goalsOf(db), 2027)).toEqual({ year: 2026, books: 12 });
  });

  test('with no books goal there is nothing to ask', () => {
    const db = memoryDb();
    W.setGoals(db, 0, 20, 2026);
    expect(goalsOf(db)).toEqual({ books_year: 0, pages_day: 20 });
    expect(shouldAskGoal(readLibrary(db), JAN, false)).toBe(false);
  });

  test('skipping a whole year still names the year the goal was for', () => {
    expect(pastGoalLine(readLibrary(december()), pastGoal(goalsOf(december()), 2028)!)).toBe('Your 2026 goal was 24 books. You read 3.');
  });
});

describe('opening by itself', () => {
  test('once a year, and never over a running timer', () => {
    const db = december();
    expect(shouldAskGoal(readLibrary(db), JAN, true)).toBe(false);
    expect(shouldAskGoal(readLibrary(db), JAN, false)).toBe(true);
    W.setSetting(db, 'goal_asked', 2027);
    expect(shouldAskGoal(readLibrary(db), JAN, false)).toBe(false);
    // Dismissed, not answered: the goal is still last year's, so Goals keeps asking.
    expect(pastGoal(goalsOf(db), 2027)).toEqual({ year: 2026, books: 24 });
    expect(shouldAskGoal(readLibrary(db), '2028-01-01', false)).toBe(true);
  });
});

describe('setting the new year’s goal', () => {
  test('accepting last year’s number makes it 2027’s, and the counts start clean', () => {
    const db = december();
    W.setGoals(db, 24, 20, 2027);
    const lib = readLibrary(db);
    expect(lib.settings.goals).toEqual({ books_year: 24, pages_day: 20, year: 2027, last: { year: 2026, books: 24 } });
    expect(yearPace(lib, JAN)).toMatchObject({ year: '2027', goal: 24, done: 0, left: 24, nightsLeft: 364 });
    expect(goalStatus(lib, JAN).books).toMatchObject({ year: '2027', goal: 24, done: 0, left: 24 });
    expect(comeback(lib, JAN)).toMatchObject({ year: '2027', finished: [] });
    expect(shouldAskGoal(lib, JAN, false)).toBe(false);
  });

  test('a book finished in the new year counts there only', () => {
    const db = december();
    W.setGoals(db, 30, 20, 2027);
    read(db, 'd', JAN);
    const lib = readLibrary(db);
    expect(yearPace(lib, JAN)).toMatchObject({ goal: 30, done: 1, left: 29 });
    expect(comeback(lib, JAN).finished.map((b) => b.id)).toEqual(['d']);
    expect(pastGoalLine(lib, lib.settings.goals.last!)).toBe('Your 2026 goal was 24 books. You read 3.');
  });

  test('last year becomes the year to compare with, at the books really read', () => {
    const db = december();
    W.setGoals(db, 24, 20, 2027);
    const lib = readLibrary(db);
    expect(lib.settings.benchmark).toEqual({ year: 2026, books: 3, auto: true });
    expect(comeback(lib, JAN).mark).toEqual({ year: 2026, books: 3 });
    expect(booksByYear(lib, JAN).map((y) => [y.year, y.books, y.told])).toEqual([['2025', 1, false], ['2026', 3, false], ['2027', 0, false]]);
  });

  test('a comparison year the app filled in moves on the year after', () => {
    const db = december();
    W.setGoals(db, 24, 20, 2027);
    read(db, 'd', JAN);
    W.setGoals(db, 24, 20, 2028);
    expect(readLibrary(db).settings.benchmark).toEqual({ year: 2027, books: 1, auto: true });
    expect(goalsOf(db).last).toEqual({ year: 2027, books: 24 });
  });

  test('a comparison year the reader picked, or switched off, is left alone', () => {
    const own = december();
    W.setBenchmark(own, 2020, 50);
    W.setGoals(own, 24, 20, 2027);
    expect(readLibrary(own).settings.benchmark).toEqual({ year: 2020, books: 50 });

    const off = december();
    W.setGoals(off, 24, 20, 2027);
    W.setBenchmarkOn(off, false);
    W.setGoals(off, 24, 20, 2028);
    expect(readLibrary(off).settings.benchmark).toEqual({ year: 2026, books: 3, off: true, auto: true });
  });

  test('a year with nothing read is not something to compare with', () => {
    const db = memoryDb();
    W.setGoals(db, 12, 0, 2026);
    W.setGoals(db, 12, 0, 2027);
    expect(readLibrary(db).settings.benchmark).toBeUndefined();
  });

  test('choosing no goal is an answer too', () => {
    const db = december();
    W.setGoals(db, 0, 20, 2027);
    expect(goalsOf(db)).toEqual({ books_year: 0, pages_day: 20, last: { year: 2026, books: 24 } });
    expect(shouldAskGoal(readLibrary(db), JAN, false)).toBe(false);
  });
});

describe('what does not change', () => {
  test('a goal changed mid-year stays that year’s, with no comparison added', () => {
    const db = december();
    W.setGoals(db, 30, 20, 2026);
    expect(goalsOf(db)).toEqual({ books_year: 30, pages_day: 20, year: 2026 });
    expect(readLibrary(db).settings.benchmark).toBeUndefined();
  });

  test('changing only pages a night in January does not turn the old goal into the new year’s', () => {
    const db = december();
    W.setPagesGoal(db, 35);
    expect(goalsOf(db)).toEqual({ books_year: 24, pages_day: 35, year: 2026 });
    expect(pastGoal(goalsOf(db), 2027)).toEqual({ year: 2026, books: 24 });
    expect(() => W.setPagesGoal(db, 2001)).toThrow(/Pages a night/);
  });

  test('a backup carries the year, the last goal and the comparison', () => {
    const db = december();
    W.setGoals(db, 30, 20, 2027);
    const fresh = memoryDb();
    importLibrary(fresh, JSON.parse(JSON.stringify(exportLibrary(readLibrary(db)))));
    const { goals, benchmark }: Settings = readLibrary(fresh).settings;
    expect(goals).toEqual({ books_year: 30, pages_day: 20, year: 2027, last: { year: 2026, books: 24 } });
    expect(benchmark).toEqual({ year: 2026, books: 3, auto: true });
  });

  test('a nonsense year or last goal is dropped, not drawn', () => {
    expect(cleanGoals({ books_year: 12, pages_day: 0, year: 'soon', last: { year: 2026, books: 'many' } })).toEqual({ books_year: 12, pages_day: 0 });
    expect(cleanGoals({ books_year: 12, pages_day: 0, year: 2027, last: { year: 1, books: 5 } })).toEqual({ books_year: 12, pages_day: 0, year: 2027 });
  });
});

// ---- the Goals screen itself, called as a function with its hooks stood in for

let mockLib: unknown;
let mockToday = JAN;
let mockSlots: unknown[] = [];
let mockAt = 0;
let mockDb: ReturnType<typeof memoryDb>;
const mockBack = jest.fn();
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useState: (first: unknown) => {
    const i = mockAt++;
    if (!(i in mockSlots)) mockSlots[i] = first;
    return [mockSlots[i], (v: unknown) => (mockSlots[i] = typeof v === 'function' ? v(mockSlots[i]) : v)];
  },
  useMemo: (make: () => unknown) => make(),
}));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: () => null }, useAnimatedStyle: () => ({}), useSharedValue: (value: unknown) => ({ value }), withSequence: () => 0, withSpring: () => 0 }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('react-native-web/dist/exports/Keyboard', () => ({ __esModule: true, default: { dismiss: () => {} } }));
jest.mock('expo-router', () => ({ useRouter: () => ({ canGoBack: () => true, back: mockBack }) }));
jest.mock('../components/BookStack', () => ({ BookStack: () => null, STACK_MARKS: [] }));
jest.mock('../components/controls', () => ({ Button: () => null, IconButton: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useToday: () => mockToday, useClose: () => mockBack }));
jest.mock('../lib/haptics', () => ({ haptic: { record: () => {}, select: () => {}, warn: () => {}, tap: () => {} } }));
jest.mock('../lib/store', () => ({ useLib: () => mockLib, act: (change: (db: unknown) => void) => change(mockDb) }));
jest.mock('../theme', () => ({ space: {}, TARGET: 44, type: { timer: {} }, useColors: () => ({}), useFaces: () => ({}), useLight: () => false }));

function elements(node: ReactNode): ReactElement<Record<string, any>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as ReactElement<Record<string, any>>;
  return [el, ...elements(el.props.children as ReactNode)];
}
const textOf = (node: ReactNode): string => (Array.isArray(node) ? node.map(textOf).join('') : node && typeof node === 'object' && 'props' in node ? textOf((node as ReactElement<any>).props.children) : typeof node === 'string' || typeof node === 'number' ? String(node) : '');

/** Draw the screen again from what is saved. `fresh` is opening it anew. */
function draw(fresh = false) {
  if (fresh) mockSlots = [];
  mockAt = 0;
  mockLib = readLibrary(mockDb);
  const tree = (require('../screens/Goals') as { default: (p: object) => ReactNode }).default({});
  const all = elements(tree);
  const { Button } = require('../components/controls') as { Button: unknown };
  const buttons = all.filter((e) => e.type === Button);
  return { words: textOf(tree), titles: buttons.map((b) => b.props.title as string), press: (title: string) => buttons.find((b) => b.props.title === title)!.props.onPress(), step: (label: string) => all.find((e) => e.props.label === label)!.props.onStep() };
}

describe('the Goals screen in January', () => {
  beforeEach(() => {
    mockDb = december();
    mockToday = JAN;
    mockBack.mockClear();
  });
  afterEach(() => {
    mockSlots = [];
  });

  test('asks for the new year, with last year’s goal named as last year’s and its number one tap away', () => {
    const s = draw(true);
    expect(s.words).toContain('How many books in 2027?');
    expect(s.words).toContain('Your 2026 goal was 24 books. You read 3.');
    expect(s.titles).toEqual(['Set 24 books for 2027', 'Not now']);
    s.press('Set 24 books for 2027');
    expect(goalsOf(mockDb)).toMatchObject({ books_year: 24, year: 2027, last: { year: 2026, books: 24 } });
    expect(draw().titles).toEqual(['Goals set']);
  });

  test('Not now changes nothing and the question is there again next time', () => {
    const before = goalsOf(mockDb);
    draw(true).press('Not now');
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(goalsOf(mockDb)).toEqual(before);
    expect(draw(true).titles).toEqual(['Set 24 books for 2027', 'Not now']);
  });

  test('pages a night can be saved without answering for the year', () => {
    draw(true).step('Five more pages a night');
    expect(draw().titles).toEqual(['Save goals', 'Save only pages a night']);
    draw().press('Save only pages a night');
    expect(goalsOf(mockDb)).toEqual({ books_year: 24, pages_day: 25, year: 2026 });
    expect(draw().titles).toEqual(['Set 24 books for 2027', 'Not now']);
  });

  test('in December nothing about the screen is different', () => {
    mockToday = DEC;
    const s = draw(true);
    expect(s.titles).toEqual(['Goals set']);
    expect(s.words).not.toContain('Your 2026 goal was');
    s.step('One more book');
    expect(draw().titles).toEqual(['Change goal to 25 books']);
  });
});
