// Simple, dynamic outlier checks for mislogged sessions: measured against the reader's own
// usual, with a few absolute limits nobody reads past. Nothing is changed, only flagged.
import { describe, expect, test } from '@jest/globals';
import { outliers } from '../lib/outliers';
import type { Session } from '../lib/types';

let n = 0;
const s = (pages: number, seconds: number | null, over: Partial<Session> = {}): Session => ({
  id: `s${++n}`, date: '2026-11-01', at: '2026-11-01T03:00:00Z', book_id: 'b1', pages, start_page: 0, end_page: pages, seconds, pace: seconds ? seconds / pages : null, ...over,
});
// Ten ordinary sessions: 20 pages at about a minute a page.
const usual = () => Array.from({ length: 10 }, (_, i) => s(20, 1200 + i * 10));

describe('outliers', () => {
  test('happy path: ordinary sessions raise nothing', () => {
    expect(outliers(usual())).toEqual([]);
  });

  test('a pace far faster than your usual is flagged, saying how much faster', () => {
    const odd = s(20, 300); // 15 s a page against about 60
    const [f] = outliers([...usual(), odd]);
    expect(f.session.id).toBe(odd.id);
    expect(f.kind).toBe('pace');
    expect(f.reason).toMatch(/4 times faster than your usual/);
  });

  test('each flag carries the short figure that makes it odd', () => {
    expect(outliers([...usual(), s(20, 300)])[0].metric).toBe('4x faster');
    expect(outliers([s(50, 200)])[0].metric).toBe('4.0 s/page');
    expect(outliers([...usual(), s(30, 6 * 3600)])[0].metric).toMatch(/6h|6:00|6 h/);
  });

  test('a pace far slower than usual is flagged too', () => {
    const odd = s(5, 1500); // 300 s a page
    expect(outliers([...usual(), odd]).map((f) => f.kind)).toEqual(['pace']);
  });

  test('under 6 seconds a page is flagged even with too little history to know your usual', () => {
    const [f] = outliers([s(50, 200)]);
    expect(f.kind).toBe('pace');
    expect(f.reason).toMatch(/4\.0 seconds a page/);
  });

  test('with fewer than five timed sessions, only the absolute limits apply', () => {
    expect(outliers([s(20, 1200), s(20, 300)])).toEqual([]);
  });

  test('a session over five hours reads as a timer left running', () => {
    const [f] = outliers([...usual(), s(30, 6 * 3600)]);
    expect(f.kind).toBe('length');
    expect(f.reason).toMatch(/6h/);
  });

  test('an unlikely number of pages in one sitting, timed or not, reads as a typo', () => {
    const [f] = outliers([...usual(), s(420, null)]);
    expect(f.kind).toBe('pages');
    expect(f.reason).toMatch(/420 pages/);
  });

  test('one impossibly fast lap inside a normal session is flagged', () => {
    const odd = s(20, 1200, { splits: [{ pages: 10, seconds: 30 }, { pages: 10, seconds: 1170 }] });
    const [f] = outliers([...usual(), odd]);
    expect(f.kind).toBe('lap');
    expect(f.reason).toMatch(/lap of 10 pages in 0:30/);
  });

  test('a session the reader said is right is not flagged again', () => {
    const odd = s(20, 300);
    expect(outliers([...usual(), odd], [odd.id])).toEqual([]);
  });

  test('each session is flagged once, for its most telling reason', () => {
    const odd = s(400, 600); // too many pages and too fast
    expect(outliers([...usual(), odd])).toHaveLength(1);
  });

  test('no sessions, no flags', () => {
    expect(outliers([])).toEqual([]);
  });
});
