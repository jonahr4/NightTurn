import { describe, expect, test } from '@jest/globals';
import { openOverlaps, overlapKey, overlaps } from '../../lib/sync/overlaps';
import type { Session } from '../../lib/types';

const s = (id: string, start: number | null, end: number | null, book_id = 'b1'): Session => ({
  id,
  book_id,
  date: '2026-12-09',
  at: '2026-12-09T03:00:00Z',
  pages: (end ?? 0) - (start ?? 0) || 1,
  start_page: start,
  end_page: end,
  seconds: 600,
  pace: null,
});

describe('overlaps', () => {
  test('back-to-back sessions do not overlap', () => {
    expect(overlaps([s('a', 0, 10), s('b', 10, 20)])).toEqual([]);
  });

  test('the same pages read twice are flagged, with how many pages', () => {
    expect(overlaps([s('a', 286, 316), s('b', 300, 320)])).toEqual([expect.objectContaining({ book_id: 'b1', pages: 16 })]);
  });

  test('one session inside another', () => {
    expect(overlaps([s('a', 0, 100), s('b', 40, 50)])[0].pages).toBe(10);
  });

  test('different books never overlap', () => {
    expect(overlaps([s('a', 0, 10, 'b1'), s('b', 0, 10, 'b2')])).toEqual([]);
  });

  test('sessions logged without pages are left out', () => {
    expect(overlaps([s('a', null, null), s('b', 0, 10)])).toEqual([]);
  });

  test('every overlapping pair is reported once', () => {
    expect(overlaps([s('a', 0, 30), s('b', 10, 40), s('c', 20, 50)])).toHaveLength(3);
  });

  test('no sessions, no overlaps', () => {
    expect(overlaps([])).toEqual([]);
  });
});

describe('overlapKey and openOverlaps', () => {
  test('happy path: a pair kept as both is no longer flagged', () => {
    const list = [s('a', 286, 316), s('b', 300, 320)];
    const [o] = overlaps(list);
    expect(openOverlaps(list, [overlapKey(o)])).toEqual([]);
  });

  test('the key is the same whichever order the two sessions come in', () => {
    const [x] = overlaps([s('a', 0, 20), s('b', 10, 30)]);
    const [y] = overlaps([s('b', 10, 30), s('a', 0, 20)]);
    expect(overlapKey(x)).toBe(overlapKey(y));
  });

  test('keeping one pair leaves the other pairs flagged', () => {
    const list = [s('a', 0, 20), s('b', 10, 30), s('c', 15, 25)];
    const all = overlaps(list);
    expect(all).toHaveLength(3);
    expect(openOverlaps(list, [overlapKey(all[0])])).toHaveLength(2);
  });

  test('keys for sessions that no longer exist change nothing', () => {
    const list = [s('a', 0, 20), s('b', 10, 30)];
    expect(openOverlaps(list, ['gone|also-gone'])).toHaveLength(1);
  });

  test('no kept list at all is the same as an empty one', () => {
    const list = [s('a', 0, 20), s('b', 10, 30)];
    expect(openOverlaps(list, undefined)).toHaveLength(1);
  });
});
