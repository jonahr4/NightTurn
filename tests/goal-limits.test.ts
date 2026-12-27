// The yearly goal can never grow past what the Goals pile and the year's shelf can draw, however it
// arrives: the arrows, the typed box, a save, an old backup or another device.
import { describe, expect, test } from '@jest/globals';
import { STACK_MAX } from '../components/BookStack';
import { importLibrary } from '../lib/db/import';
import { readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import { dayOf } from '../lib/dates';
import { stepGoal, stepPages, typedGoal } from '../lib/goals';
import { BOOKS_GOAL_MAX, cleanGoals, PAGES_GOAL_MAX } from '../lib/types';
import { memoryDb } from './sqlite';

const file = (settings: object) => ({ books: [], laps: [], notes: [], settings } as never);

describe('the cap', () => {
  test('is small enough for a shelf: at most four rows of spines', () => {
    expect(BOOKS_GOAL_MAX).toBeLessThanOrEqual(17 * 4);
  });
  test('the pile draws exactly up to the cap, so every goal has a book to land on', () => {
    expect(STACK_MAX).toBe(BOOKS_GOAL_MAX);
  });
});

describe('the arrows', () => {
  test('step by one book', () => {
    expect(stepGoal(12, 1)).toBe(13);
    expect(stepGoal(12, -1)).toBe(11);
  });
  test('stop at zero and at the cap', () => {
    expect(stepGoal(0, -1)).toBe(0);
    expect(stepGoal(BOOKS_GOAL_MAX, 1)).toBe(BOOKS_GOAL_MAX);
    expect(stepGoal(BOOKS_GOAL_MAX - 1, 5)).toBe(BOOKS_GOAL_MAX);
  });
  test('held down for a long time still never pass the cap', () => {
    let n = 0;
    for (let i = 0; i < 1000; i++) n = stepGoal(n, 1);
    expect(n).toBe(BOOKS_GOAL_MAX);
  });
  test('pages a night move in fives, snapping a typed odd number to the next five', () => {
    expect(stepPages(20, 1)).toBe(25);
    expect(stepPages(20, -1)).toBe(15);
    expect(stepPages(23, 1)).toBe(25);
    expect(stepPages(23, -1)).toBe(20);
    expect(stepPages(0, -1)).toBe(0);
    expect(stepPages(PAGES_GOAL_MAX, 1)).toBe(PAGES_GOAL_MAX);
  });
});

describe('the typed box', () => {
  test('empty means no change', () => {
    expect(typedGoal('')).toEqual({ value: null, over: false });
  });
  test('a number within the cap is the goal', () => {
    expect(typedGoal('24')).toEqual({ value: 24, over: false });
    expect(typedGoal('0')).toEqual({ value: 0, over: false });
  });
  test('a ridiculous number lands on the cap and says so', () => {
    expect(typedGoal('999')).toEqual({ value: BOOKS_GOAL_MAX, over: true });
    expect(typedGoal(String(BOOKS_GOAL_MAX + 1))).toEqual({ value: BOOKS_GOAL_MAX, over: true });
    expect(typedGoal(String(BOOKS_GOAL_MAX))).toEqual({ value: BOOKS_GOAL_MAX, over: false });
  });
  test('stray characters from a paste are ignored', () => {
    expect(typedGoal('3-0 ')).toEqual({ value: 30, over: false });
    expect(typedGoal('abc')).toEqual({ value: null, over: false });
  });
});

describe('saving', () => {
  test('a goal past the cap is refused and nothing changes', () => {
    const db = memoryDb();
    W.setGoals(db, 24, 20);
    expect(() => W.setGoals(db, BOOKS_GOAL_MAX + 1, 20)).toThrow(/up to 60/);
    expect(() => W.setGoals(db, 1000, 20)).toThrow();
    expect(readSettings(db).goals).toEqual({ books_year: 24, pages_day: 20, year: Number(dayOf().slice(0, 4)) });
  });
  test('the cap itself is allowed', () => {
    const db = memoryDb();
    W.setGoals(db, BOOKS_GOAL_MAX, 0);
    expect(readSettings(db).goals.books_year).toBe(BOOKS_GOAL_MAX);
  });
});

describe('goals that arrive from elsewhere are drawn within the cap', () => {
  test('an old backup with a huge goal imports, and reads back capped', () => {
    const db = memoryDb();
    importLibrary(db, file({ goals: { books_year: 500, pages_day: 99999 } }));
    expect(readSettings(db).goals).toEqual({ books_year: BOOKS_GOAL_MAX, pages_day: PAGES_GOAL_MAX });
  });
  test('a stored goal written by an older version (or synced in) reads back capped', () => {
    const db = memoryDb();
    W.setSetting(db, 'goals', { books_year: 365, pages_day: 30 });
    expect(readSettings(db).goals).toEqual({ books_year: BOOKS_GOAL_MAX, pages_day: 30 });
  });
  test('nonsense reads as no goal', () => {
    expect(cleanGoals({ books_year: -4, pages_day: 'lots' })).toEqual({ books_year: 0, pages_day: 0 });
    expect(cleanGoals(undefined)).toEqual({ books_year: 0, pages_day: 0 });
    expect(cleanGoals({ books_year: 12.6, pages_day: Infinity })).toEqual({ books_year: 13, pages_day: 0 });
  });
});
