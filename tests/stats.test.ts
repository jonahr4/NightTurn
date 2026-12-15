import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import { clock, parseClock, parsePage } from '../lib/format';
import { forecast, forecastLine, insights, milestones, recap, timeOfDay, yearReview } from '../lib/insights';
import { averagePace, buildSession, records, streaks, targetPlan, totals } from '../lib/stats';
import { bestProgression, booksByYear, comeback, monthly, thenNow } from '../lib/trends';
import { logSession } from '../lib/db/write';
import { memoryDb, seed } from './sqlite';

const load = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return { db, lib: readLibrary(db) };
};

describe('the real data, matched against the web app', () => {
  const { lib } = load();
  const redRising = lib.sessions.filter((s) => s.book_id === 'b1');

  test('Red Rising: 4 sessions, 75 pages, 5091 seconds', () => {
    expect(totals(redRising)).toEqual({ sessions: 4, pages: 75, seconds: 5091 });
    expect(lib.books.find((b) => b.id === 'b1')).toMatchObject({ current_page: 286, total_pages: 380, shelf: 'current' });
  });

  test('pace, records and streaks', () => {
    const r = records(lib.sessions);
    expect(clock(r.fastest!.value)).toBe('10:38');
    expect(r.best!.value).toBe(2553 / 40);
    expect(averagePace(lib.sessions)).toBe(5091 / 75);
    expect(streaks(lib.sessions, '2026-12-05')).toMatchObject({ current: 1, longest: 2 });
    expect(streaks(lib.sessions, '2026-12-06').current).toBe(1);
    expect(streaks(lib.sessions, '2026-12-07').current).toBe(0);
  });

  test('an estimate with no recent rhythm says nights, not a pretend date', () => {
    const f = forecast(lib, lib.books[0], '2026-12-08')!;
    expect(f.basis).toBe('nightly');
    expect(f.left).toBe(94);
    expect(forecastLine(f)).toMatch(/more nights like your usual \d+ pages/);
  });

  test('time of day claims nothing without two solid slots', () => {
    expect(timeOfDay(lib.sessions.slice(0, 2)).best).toBeNull();
  });

  test('then and now compares without overlap', () => {
    const t = thenNow(lib.sessions, lib.sessions[0].book_id)!;
    expect(t.k).toBe(2);
    expect(t.then).toBeCloseTo((270 + 1216) / 19);
    expect(t.now).toBeCloseTo((1052 + 2553) / 56);
    expect(bestProgression(lib.sessions).map((s) => s.pace)).toEqual([1216 / 17, 1052 / 16, 2553 / 40]);
  });

  test('months before tracking are untracked, not zero', () => {
    const m = monthly(lib.sessions, '2026-12-08', 6);
    expect(m.map((x) => x.tracked)).toEqual([false, false, false, true, true, true]);
    expect(m.map((x) => x.pages)).toEqual([0, 0, 0, 35, 0, 40]);
  });

  test('no past year is compared until the reader sets one, and switching it off takes the comparison away', () => {
    const c = comeback(lib, '2026-12-08');
    expect(c.mark).toBeNull();
    expect(c.pagesNight).toBe(0);
    const off = comeback({ ...lib, settings: { ...lib.settings, benchmark: { year: 2020, books: 50, off: true } } }, '2026-12-08');
    expect(off.mark).toBeNull();
    expect(off.pagesNight).toBe(0);
  });

  test('reading like 2020, once the reader sets it', () => {
    const set = { ...lib, settings: { ...lib.settings, benchmark: { year: 2020, books: 50 } } };
    const c = comeback(set, '2026-12-08');
    expect(c.mark).toEqual({ year: 2020, books: 50 });
    expect(c.finished).toHaveLength(0);
    expect(c.length).toBe(Math.round((380 + 384 + 464) / 3));
    expect(c.pagesNight).toBe(Math.ceil((50 * c.length) / 365));
    expect(booksByYear(set, '2026-12-08')).toEqual([
      { year: '2020', books: 50, told: true, current: false },
      { year: '2026', books: 0, told: false, current: true },
    ]);
  });

  test('insights, milestones and year review have something to say', () => {
    expect(insights(lib, lib.books[0], '2026-12-06').length).toBeGreaterThan(0);
    expect(milestones(lib, '2026-12-06')[0].text).toContain('pages');
    expect(yearReview(lib, '2026')).toMatchObject({ pages: 75, nights: 4, longestStreak: 2 });
  });

  test('an overdue target is reported as overdue', () => {
    expect(targetPlan(lib.books[0], '2026-12-08')).toMatchObject({ overdue: true, left: 94 });
  });

  test('a recap names the record a session broke', () => {
    const { db, lib: before } = load();
    logSession(db, { id: 'fast', book_id: 'b1', at: '2026-12-09T03:00:00Z', start_page: 286, end_page: 306, seconds: 1000 });
    const r = recap(before, readLibrary(db), 'fast', '2026-12-08')!;
    expect(r.lines.map((l) => l.text).join(' ')).toMatch(/New fastest 10 pages: 8:20, was 10:38/);
  });
});

describe('small helpers', () => {
  test('buildSession keeps splits only when they agree with the pages', () => {
    const laps = [{ pages: 10, ms: 600_000 }];
    expect(buildSession({ startPage: 0, endPage: 15, laps, tailMs: 300_000 }).splits).toHaveLength(2);
    expect(buildSession({ startPage: 0, endPage: 10, laps, tailMs: 5000 })).toMatchObject({ seconds: 600 });
    expect(buildSession({ startPage: 0, endPage: 7, laps, tailMs: 0 }).splits).toBeNull();
  });
  test('parsing pages and times', () => {
    expect(parsePage('50%', 'page', 380)).toBe(190);
    expect(parsePage('400', 'page', 380)).toBeNull();
    expect(parseClock('1:02:05')).toBe(3725);
    expect(parseClock('42')).toBe(2520);
    expect(parseClock('4:75')).toBeNull();
  });
});
