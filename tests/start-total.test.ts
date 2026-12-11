// The Start sheet now always shows the page count, so clearing that field must never wipe a
// count the book already has.
import { describe, expect, test } from '@jest/globals';
import { readTotal } from '../lib/pages';

describe('readTotal', () => {
  test('happy path: a new count replaces the old one', () => {
    expect(readTotal('412', 380)).toBe(412);
  });
  test('an empty field for a book with a count is refused, not saved as zero', () => {
    expect(() => readTotal('', 380)).toThrow(/page count/);
    expect(() => readTotal('   ', 380)).toThrow(/page count/);
  });
  test('an empty field for a book without a count stays optional', () => {
    expect(readTotal('', 0)).toBe(0);
  });
  test('zero is refused for a book that has a count', () => {
    expect(() => readTotal('0', 380)).toThrow(/page count/);
  });
  test('not a whole number is refused', () => {
    expect(() => readTotal('12.5', 0)).toThrow(/whole number/);
    expect(() => readTotal('abc', 380)).toThrow(/whole number/);
  });
  test('surrounding spaces are fine', () => {
    expect(readTotal(' 300 ', 380)).toBe(300);
  });
});
