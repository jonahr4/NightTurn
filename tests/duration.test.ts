// The iOS countdown wheel works in hours and minutes. Seconds already on a session are kept
// unless the reader actually moves the wheel.
import { describe, expect, test } from '@jest/globals';
import { fromWheel, toWheel } from '../lib/duration';

describe('toWheel', () => {
  test('happy path: hours and minutes on the wheel, seconds dropped', () => {
    const d = toWheel(42 * 60 + 33);
    expect([d.getHours(), d.getMinutes()]).toEqual([0, 42]);
  });
  test('over an hour', () => {
    const d = toWheel(3600 + 5 * 60);
    expect([d.getHours(), d.getMinutes()]).toEqual([1, 5]);
  });
  test('nothing set yet starts at 25 minutes', () => {
    const d = toWheel(null);
    expect([d.getHours(), d.getMinutes()]).toEqual([0, 25]);
  });
  test('beyond what the wheel holds stops at 23:59', () => {
    const d = toWheel(30 * 3600);
    expect([d.getHours(), d.getMinutes()]).toEqual([23, 59]);
  });
});

describe('fromWheel', () => {
  const at = (h: number, m: number) => new Date(2000, 0, 1, h, m, 0);
  test('happy path: a new wheel value becomes whole minutes', () => {
    expect(fromWheel(at(0, 30), 42 * 60 + 33)).toBe(30 * 60);
  });
  test('the wheel left on the same minute keeps the seconds', () => {
    expect(fromWheel(at(0, 42), 42 * 60 + 33)).toBe(42 * 60 + 33);
  });
  test('an untimed session gets whole minutes', () => {
    expect(fromWheel(at(1, 2), null)).toBe(3720);
  });
  test('zero on the wheel is a minute, the least it can mean', () => {
    expect(fromWheel(at(0, 0), null)).toBe(60);
  });
});
