// How a reading speed is written, the same on every screen.
import { describe, expect, test } from '@jest/globals';
import { PACE_UNIT, paceText, paceWithUnit } from '../lib/format';

describe('paceText', () => {
  test('one decimal below 100 seconds a page', () => {
    expect(paceText(63.84)).toBe('63.8');
    expect(paceText(4)).toBe('4.0');
    expect(paceText(99.94)).toBe('99.9');
  });
  test('whole seconds from 100 up, as the timer has always shown them', () => {
    expect(paceText(135)).toBe('135');
    expect(paceText(135.6)).toBe('136');
  });
  test('a dash when there is no pace, or a lap with no pages', () => {
    expect(paceText(null)).toBe('-');
    expect(paceText(undefined)).toBe('-');
    expect(paceText(60 / 0)).toBe('-');
  });
  test('the unit is the same everywhere', () => {
    expect(PACE_UNIT).toBe('s/page');
    expect(paceWithUnit(12.34)).toBe('12.3 s/page');
    expect(paceWithUnit(null)).toBe('- s/page');
  });
});
