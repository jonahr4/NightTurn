import { describe, expect, jest, test } from '@jest/globals';
import { importLibrary } from '../lib/db/import';
import { readSettings } from '../lib/db/read';
import { setSetting } from '../lib/db/write';
import { ACCENTS, BASES, contrast, customPalette, DEFAULT_LOOK, isLook, STRENGTHS } from '../theme/custom';
import { palettes } from '../theme/tokens';
import { memoryDb } from './sqlite';

// colorsFor lives next to the store hook; load it without the store.
jest.mock('../lib/store', () => ({ useStore: () => undefined }));
// eslint-disable-next-line import/first
import { colorsFor } from '../theme';

describe('custom appearance', () => {
  test('every combination stays readable', () => {
    for (const base of BASES)
      for (const accent of ACCENTS)
        for (const text of STRENGTHS) {
          const c = customPalette(palettes, { base, accent, text });
          const where = `${base}/${accent}/${text}`;
          expect([where, contrast(c.ink, c.bg) >= 7]).toEqual([where, true]);
          expect([where, contrast(c.ink, c.surface) >= 4.5]).toEqual([where, true]);
          expect([where, contrast(c.accent, c.bg) >= 4.5]).toEqual([where, true]);
          expect([where, contrast(c.onAccent, c.accent) >= 4.5]).toEqual([where, true]);
        }
  });

  test('the default custom look on Night is exactly Night', () => {
    expect(customPalette(palettes, DEFAULT_LOOK)).toEqual(palettes.night);
    expect(colorsFor({ theme: 'night' })).toBe(palettes.night);
    expect(colorsFor({ theme: 'custom', custom: { base: 'paper', accent: 'blue', text: 'standard' } }).bg).toBe(palettes.paper.bg);
  });

  test('only well formed looks are accepted', () => {
    expect(isLook(DEFAULT_LOOK)).toBe(true);
    expect(isLook({ base: 'night', accent: 'pink', text: 'standard' })).toBe(false);
    expect(isLook(null)).toBe(false);
  });

  test('settings read a saved look, and fall back when custom has none', () => {
    const db = memoryDb();
    setSetting(db, 'theme', 'custom');
    expect(readSettings(db).custom).toEqual(DEFAULT_LOOK);
    setSetting(db, 'custom', { base: 'ember', accent: 'sage', text: 'soft' });
    expect(readSettings(db)).toMatchObject({ theme: 'custom', custom: { base: 'ember', accent: 'sage', text: 'soft' } });
    setSetting(db, 'custom', { base: 'ember', accent: 'neon', text: 'soft' } as never);
    expect(readSettings(db).custom).toEqual(DEFAULT_LOOK);
  });

  test('a backup brings its custom look along, without replacing one chosen here', () => {
    const db = memoryDb();
    importLibrary(db, { books: [], laps: [], notes: [], settings: { theme: 'custom', custom: { base: 'paper', accent: 'rose', text: 'bright' } } } as never);
    expect(readSettings(db)).toMatchObject({ theme: 'custom', custom: { base: 'paper', accent: 'rose', text: 'bright' } });
    importLibrary(db, { books: [], laps: [], notes: [], settings: { theme: 'night', custom: { base: 'night', accent: 'blue', text: 'soft' } } } as never);
    expect(readSettings(db).custom?.accent).toBe('rose');
  });
});
