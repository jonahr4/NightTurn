// Removing a book from the bookshelf (PR #40 round 3): one action from Edit details, the book page
// and a long press on Books, and the confirmation says plainly what goes with the book.
import { describe, expect, test } from '@jest/globals';
import { REMOVE_LABEL, removeWords } from '../lib/remove';

const dune = { title: 'Dune' };
const s = (pages: number, seconds: number | null) => ({ pages, seconds });

describe('removeWords', () => {
  test('a book never read: it leaves the library, nothing else is mentioned', () => {
    const w = removeWords(dune, [], 0);
    expect(w.title).toBe('Remove from your bookshelf?');
    expect(w.message).toBe('Dune leaves your library. This cannot be undone.');
    expect(w.action).toBe('Remove book');
  });

  test('a book with notes only says the notes go too', () => {
    expect(removeWords(dune, [], 2).message).toBe('Dune leaves your library. Its 2 notes go too. This cannot be undone.');
    expect(removeWords(dune, [], 1).message).toBe('Dune leaves your library. Its 1 note goes too. This cannot be undone.');
  });

  test('a read book names its sessions, pages and time, and what that does to the stats', () => {
    const w = removeWords(dune, [s(40, 3600), s(30, 1800)], 1);
    expect(w.message).toBe('Dune leaves your library. Its 2 reading sessions (70 pages, 1h 30m) and 1 note go too. Your stats, streak and badges stop counting that reading. This cannot be undone.');
  });

  test('sessions logged by hand without a time leave the time out', () => {
    expect(removeWords(dune, [s(25, null)], 0).message).toContain('Its 1 reading session (25 pages) goes too.');
  });

  test('the button says the same thing everywhere', () => {
    expect(REMOVE_LABEL).toBe('Remove from bookshelf');
  });
});
