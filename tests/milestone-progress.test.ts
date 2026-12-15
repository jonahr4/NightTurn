import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import { milestones } from '../lib/insights';
import { totals } from '../lib/stats';
import { memoryDb, seed } from './sqlite';

describe('milestones carry their own progress', () => {
  const db = memoryDb();
  importLibrary(db, seed());
  const lib = readLibrary(db);
  const all = milestones(lib, '2026-12-06');

  test('every bar runs from the last mark to the next, with the real position inside it', () => {
    expect(all.length).toBeGreaterThan(0);
    for (const m of all) {
      expect(m.from).toBeLessThanOrEqual(m.at);
      expect(m.at).toBeLessThan(m.to);
      expect(m.need.length).toBeGreaterThan(0);
      expect(m.goal.length).toBeGreaterThan(0);
    }
  });

  test('pages logged use the real total and the mark before it', () => {
    const p = all.find((m) => m.id === 'pages');
    if (!p) return;
    expect(p.at).toBe(totals(lib.sessions).pages);
    // Tonight's wording reads as a sentence, never as a range ("25 pages to 100 pages").
    expect(p.text).toMatch(/^[\d,]+ more pages? until /);
    expect(p.text.endsWith(p.goal)).toBe(true);
  });

  test('a book in progress points at its next quarter', () => {
    const b = all.find((m) => m.kind === 'book');
    if (!b) return;
    const book = lib.books.find((x) => x.id === b.bookId)!;
    expect(b.at).toBe(book.current_page);
    expect(b.to - b.from).toBeLessThanOrEqual(Math.ceil(book.total_pages / 4) + 1);
  });
});
