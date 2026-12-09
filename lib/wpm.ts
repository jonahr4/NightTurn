// Words a minute: pages a minute times the book's measured words a page. Only books with
// a scan have one, and a book's words a page is never lent to another book.
import { isTimed } from './stats';
import type { Book, Library, Session } from './types';

export const wordsPerPage = (book?: Book) => book?.meta?.words?.per_page ?? null;

export const sessionWpm = (s: Session, wpp: number | null) => (wpp && isTimed(s) ? (s.pages * wpp) / (s.seconds! / 60) : null);

export type WordSession = { session: Session; book: Book; wpm: number };

/** Words and minutes over sessions, as one speed: weighted by time, not a mean of sessions. */
const speed = (list: WordSession[]) => {
  let words = 0;
  let minutes = 0;
  for (const x of list) {
    words += x.session.pages * wordsPerPage(x.book)!;
    minutes += x.session.seconds! / 60;
  }
  return minutes ? words / minutes : null;
};

export function wordStats(lib: Pick<Library, 'books' | 'sessions'>) {
  const byId = new Map(lib.books.map((b) => [b.id, b]));
  const sessions: WordSession[] = [];
  let skipped = 0;
  for (const s of lib.sessions) {
    if (!isTimed(s)) continue;
    const book = byId.get(s.book_id);
    const wpm = sessionWpm(s, wordsPerPage(book));
    if (wpm === null) skipped++;
    else sessions.push({ session: s, book: book!, wpm });
  }
  // Under 5 pages is too short a sample to call a record, as with pace.
  const best = sessions.filter((x) => x.session.pages >= 5).reduce<WordSession | null>((m, x) => (!m || x.wpm > m.wpm ? x : m), null);
  const books = lib.books
    .map((book) => {
      const mine = sessions.filter((x) => x.book === book);
      return { book, wpm: speed(mine)!, sessions: mine.length };
    })
    .filter((r) => r.wpm)
    .sort((a, b) => b.wpm - a.wpm);
  return { scanned: lib.books.filter((b) => wordsPerPage(b)), sessions, overall: speed(sessions), best, books, skipped };
}

/** Words a minute to expect in one book: its own once it has 10 timed pages, else across scanned books. */
export function wpmFor(lib: Pick<Library, 'books' | 'sessions'>, book: Book): number | null {
  const all = wordStats(lib).sessions;
  const mine = all.filter((x) => x.book.id === book.id);
  return mine.reduce((n, x) => n + x.session.pages, 0) >= 10 ? speed(mine) : speed(all);
}

/** Time left in a scanned book, worked out in words. null when there is no honest words estimate. */
export function wordsLeft(lib: Pick<Library, 'books' | 'sessions'>, book: Book) {
  const wpp = wordsPerPage(book);
  if (!wpp || !book.total_pages || book.shelf === 'read') return null;
  const left = book.total_pages - book.current_page;
  const wpm = wpmFor(lib, book);
  if (left <= 0 || !wpm) return null;
  const words = left * wpp;
  return { words, wpm, seconds: (words / wpm) * 60 };
}
