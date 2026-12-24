// How numbers are written: one pace format and one plural rule for every screen.
import { describe, expect, test } from '@jest/globals';
import { PACE_UNIT, paceText, paceWithUnit, plural } from '../lib/format';
import { agoLine } from '../lib/syncStatus';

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

describe('plural', () => {
  test('adds an s by default, with thousands separated', () => {
    expect(plural(1, 'page')).toBe('1 page');
    expect(plural(0, 'page')).toBe('0 pages');
    expect(plural(1204, 'page')).toBe('1,204 pages');
  });
  test('takes the plural when an s is wrong', () => {
    expect(plural(1, 'unreadable entry', 'unreadable entries')).toBe('1 unreadable entry');
    expect(plural(3, 'unreadable entry', 'unreadable entries')).toBe('3 unreadable entries');
  });
  test('the wording that used to build its own plurals reads the same', () => {
    const now = Date.parse('2026-12-24T12:00:00Z');
    expect(agoLine(now - 60_000, now)).toBe('1 minute ago');
    expect(agoLine(now - 5 * 60_000, now)).toBe('5 minutes ago');
  });
});
