// The badge row on Habit and Speed: earned newest first, then the next one of each kind.
import { describe, expect, test } from '@jest/globals';
import { shelfTiles, type Tile } from '../lib/badges';

const tile = (id: string, kind: Tile['kind'], date: string | null, pct = 0) => ({ id, kind, earned: date ? { date } : null, progress: { pct } }) as unknown as Tile;

describe('shelfTiles', () => {
  test('earned newest first, then the first locked badge of each kind, nearest done first', () => {
    const tiles = [tile('streak-2', 'streak', '2026-10-23'), tile('streak-3', 'streak', null, 30), tile('streak-5', 'streak', null, 10), tile('nights-5', 'nights', '2026-12-05'), tile('nights-10', 'nights', null, 60)];
    expect(shelfTiles(tiles).map((t) => t.id)).toEqual(['nights-5', 'streak-2', 'nights-10', 'streak-3']);
  });
});
