// Years of nightly reading, on a large synthetic library (tests only, never seed data).
// 1. The fast versions give exactly what the plain versions gave.
// 2. Time budgets, generous enough for a slow CI runner. Before the fix, at 40,000 sessions
//    on this Mac mini: bookPaces 904 ms, earned 407 ms, yearReview 70 ms.
import { beforeAll, describe, expect, test } from '@jest/globals';
import { readLibrary } from '../../lib/db/read';
import { yearReview } from '../../lib/insights';
import { isTimed } from '../../lib/stats';
import { bookPaces, earned, secondsPerPage } from '../../lib/trends';
import type { Library } from '../../lib/types';
import { bigLibrary, time } from './big';

// The plain versions, as they were before they were made to scale.
function bookPacesPlain(lib: Library) {
  return lib.books
    .map((book) => {
      const mine = lib.sessions.filter((l) => l.book_id === book.id && isTimed(l));
      return { book, sessions: mine.length, pace: secondsPerPage(mine)! };
    })
    .filter((r) => r.pace)
    .sort((a, b) => a.pace - b.pace);
}
function finishedPlain(lib: Library) {
  return lib.books.filter((b) => b.shelf === 'read' && b.finished && lib.sessions.some((l) => l.book_id === b.id)).map((b) => `Finished ${b.title}`);
}
function topBookPlain(lib: Library, year: string) {
  const per = new Map<string, number>();
  for (const l of lib.sessions.filter((s) => s.date.startsWith(year))) {
    const b = lib.books.find((x) => x.id === l.book_id);
    if (b) per.set(b.id, (per.get(b.id) || 0) + l.pages);
  }
  return [...per.entries()].sort((a, b) => b[1] - a[1])[0] || null;
}

let lib: Library;
beforeAll(() => {
  lib = readLibrary(bigLibrary({ perNight: 11 }));
});

describe('at 40,000 sessions and 3,000 books', () => {
  test('the library is that big', () => {
    expect(lib.sessions.length).toBeGreaterThan(35000);
    expect(lib.books.length).toBe(3000);
  });
  test('bookPaces matches the plain version and stays fast', () => {
    const { ms, out } = time(() => bookPaces(lib));
    expect(out.map((r) => [r.book.id, r.sessions, r.pace])).toEqual(bookPacesPlain(lib).map((r) => [r.book.id, r.sessions, r.pace]));
    expect(ms).toBeLessThan(150);
  });
  test('earned matches the plain version and stays fast', () => {
    const { ms, out } = time(() => earned(lib));
    expect(out.filter((e) => e.text.startsWith('Finished')).map((e) => e.text).sort()).toEqual(finishedPlain(lib).sort());
    expect(ms).toBeLessThan(150);
  });
  test('yearReview matches the plain version and stays fast', () => {
    const { ms, out } = time(() => yearReview(lib, '2024'));
    const plain = topBookPlain(lib, '2024');
    expect([out.topBook?.[0].id, out.topBook?.[1]]).toEqual([plain?.[0], plain?.[1]]);
    expect(ms).toBeLessThan(150);
  });
});
