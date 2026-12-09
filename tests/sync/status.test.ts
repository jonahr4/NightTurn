// What Settings says about iCloud sync, in plain words, for every state the engine reports.
import { describe, expect, test } from '@jest/globals';
import { ago, describeSync } from '../../lib/sync/status';
import type { SyncReport } from '../../lib/sync/types';

const NOW = Date.parse('2026-12-09T03:00:00Z');
const MIN = 60_000;
const report = (state: SyncReport['state'], waiting = 0): SyncReport => ({ state, pulled: 0, pushed: 0, waiting });
const view = (over: Partial<Parameters<typeof describeSync>[0]> = {}) => describeSync({ available: true, report: report('synced'), syncedAt: NOW - 3 * MIN, now: NOW, ...over });

describe('ago', () => {
  test('happy path: minutes, hours, days', () => {
    expect(ago(NOW - 5 * MIN, NOW)).toBe('5 minutes ago');
    expect(ago(NOW - 2 * 60 * MIN, NOW)).toBe('2 hours ago');
    expect(ago(NOW - 3 * 24 * 60 * MIN, NOW)).toBe('3 days ago');
  });
  test('under a minute is just now', () => {
    expect(ago(NOW - 30_000, NOW)).toBe('just now');
  });
  test('singulars', () => {
    expect(ago(NOW - MIN, NOW)).toBe('1 minute ago');
    expect(ago(NOW - 60 * MIN, NOW)).toBe('1 hour ago');
    expect(ago(NOW - 24 * 60 * MIN, NOW)).toBe('1 day ago');
  });
  test('a time in the future (another clock ahead) reads as just now, never negative', () => {
    expect(ago(NOW + 10 * MIN, NOW)).toBe('just now');
  });
  test('not a number reads as never', () => {
    expect(ago(Number.NaN, NOW)).toBe('never');
  });
});

describe('describeSync', () => {
  test('happy path: synced says on, when, and what it means', () => {
    const v = view();
    expect(v.title).toBe('On');
    expect(v.tone).toBe('good');
    expect(v.body).toContain('Last synced 3 minutes ago');
  });

  test('a build without iCloud (web, Expo Go) says sync is off and the library is local', () => {
    const v = view({ available: false, report: null, syncedAt: null });
    expect(v.title).toMatch(/off/i);
    expect(v.body).toMatch(/only on this device/);
    expect(v.tone).toBe('dim');
  });

  test('before the first round it is checking, with or without an earlier sync', () => {
    expect(view({ report: null, syncedAt: null }).body).toMatch(/Checking iCloud/);
    expect(view({ report: null }).body).toMatch(/Last synced 3 minutes ago/);
  });

  test('no account explains how to turn it on, and that nothing is lost', () => {
    const v = view({ report: report('noAccount') });
    expect(v.title).toMatch(/no iCloud account/i);
    expect(v.body).toMatch(/not signed in to iCloud/);
    expect(v.body).toMatch(/stays on this phone/);
  });

  test('a different account pauses sync and says the library here is untouched', () => {
    const v = view({ report: report('accountChanged') });
    expect(v.tone).toBe('bad');
    expect(v.title).toMatch(/paused/i);
    expect(v.body).toMatch(/different iCloud account/);
    expect(v.body).toMatch(/Nothing on this phone has changed/);
  });

  test('restricted names Screen Time or a profile', () => {
    expect(view({ report: report('restricted') }).body).toMatch(/Screen Time/);
  });

  test('offline keeps changes and still says when it last worked', () => {
    const v = view({ report: report('offline', 2) });
    expect(v.title).toMatch(/can't reach/i);
    expect(v.body).toMatch(/2 changes are kept/);
    expect(v.body).toMatch(/Last synced 3 minutes ago/);
  });

  test('offline before ever syncing does not invent a last-synced time', () => {
    expect(view({ report: report('offline'), syncedAt: null }).body).not.toMatch(/Last synced/);
  });

  test('partial says how many are waiting, singular and plural', () => {
    expect(view({ report: report('partial', 1) }).body).toMatch(/1 change is still waiting/);
    expect(view({ report: report('partial', 4) }).body).toMatch(/4 changes are still waiting/);
  });

  test('no string has an em dash', () => {
    for (const state of ['synced', 'partial', 'offline', 'noAccount', 'restricted', 'accountChanged'] as const) {
      const v = view({ report: report(state, 2) });
      expect(v.title + v.body).not.toMatch(/—/);
    }
  });
});
