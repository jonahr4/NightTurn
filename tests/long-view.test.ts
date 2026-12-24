// bookPaces, earned and yearReview: behaviour, kept while they were made to scale.
import { describe, expect, test } from '@jest/globals';
import { yearReview } from '../lib/insights';
import { bookPaces, earned } from '../lib/trends';
import { DEFAULT_SETTINGS, type Book, type Library, type Session } from '../lib/types';

const book = (id: string, over: Partial<Book> = {}): Book => ({ id, title: `T ${id}`, author: `A ${id}`, total_pages: 300, current_page: 0, shelf: 'read', rating: 0, cover: '', target_date: '', added: '2025-01-01', finished: '', ...over });
let n = 0;
const sess = (book_id: string, date: string, pages: number, seconds: number | null): Session => ({ id: `s${n++}`, book_id, date, at: `${date}T22:00:00.000Z`, pages, start_page: 0, end_page: pages, seconds, pace: seconds === null ? null : seconds / pages });
const lib = (books: Book[], sessions: Session[]): Library => ({ books, sessions, notes: [], hidden: [], settings: DEFAULT_SETTINGS });

describe('bookPaces', () => {
  test('one row per book with timed reading, fastest first', () => {
    const l = lib([book('a'), book('b')], [sess('a', '2025-02-01', 10, 900), sess('b', '2025-02-02', 10, 600), sess('a', '2025-02-03', 10, 700)]);
    expect(bookPaces(l).map((r) => [r.book.id, r.sessions, r.pace])).toEqual([['b', 1, 60], ['a', 2, 80]]);
  });
  test('books with no sessions are left out', () => {
    expect(bookPaces(lib([book('a'), book('b')], [sess('a', '2025-02-01', 10, 600)])).map((r) => r.book.id)).toEqual(['a']);
  });
  test('untimed sessions do not count, and a book with only those is left out', () => {
    const l = lib([book('a'), book('b')], [sess('a', '2025-02-01', 10, null), sess('a', '2025-02-02', 10, 500), sess('b', '2025-02-03', 20, null)]);
    expect(bookPaces(l).map((r) => [r.book.id, r.sessions, r.pace])).toEqual([['a', 1, 50]]);
  });
  test('an empty library gives nothing', () => {
    expect(bookPaces(lib([], []))).toEqual([]);
  });
  test('sessions for a book no longer in the library are ignored', () => {
    expect(bookPaces(lib([book('a')], [sess('gone', '2025-02-01', 10, 600)]))).toEqual([]);
  });
});

describe('earned', () => {
  test('finishing a book you timed is a milestone; one never timed is not', () => {
    const l = lib([book('a', { finished: '2025-03-01' }), book('b', { finished: '2025-03-02' })], [sess('a', '2025-02-01', 10, 600)]);
    const texts = earned(l).map((e) => e.text);
    expect(texts).toContain('Finished T a');
    expect(texts).not.toContain('Finished T b');
  });
  test('a book read but with no finish date, or not on the read shelf, is not finished', () => {
    const l = lib([book('a', { finished: '' }), book('b', { shelf: 'current', finished: '2025-03-01' })], [sess('a', '2025-02-01', 10, 600), sess('b', '2025-02-01', 10, 600)]);
    expect(earned(l).filter((e) => e.text.startsWith('Finished'))).toEqual([]);
  });
  // Two half-hour, 30-page sessions also earn the one-sitting badges (30 minutes, 25 pages) on the first night.
  test('page, hour and streak marks, newest first', () => {
    const l = lib([book('a')], [sess('a', '2025-02-01', 30, 1800), sess('a', '2025-02-02', 30, 1800)]);
    const [first, second] = l.sessions;
    expect(earned(l)).toEqual([
      { id: 'pages-50', kind: 'pages', value: 50, date: '2025-02-02', book_id: 'a', session_id: second.id, text: '50 pages logged' },
      { id: 'hours-1', kind: 'hours', value: 1, date: '2025-02-02', book_id: 'a', session_id: second.id, text: '1 hour of timed reading' },
      { id: 'streak-2', kind: 'streak', value: 2, date: '2025-02-02', book_id: 'a', session_id: second.id, run: 2, text: '2 nights in a row' },
      { id: 'first', kind: 'first', value: 1, date: '2025-02-01', book_id: 'a', session_id: first.id, text: 'First session on the clock' },
      { id: 'sitting-30', kind: 'sitting', value: 30, date: '2025-02-01', book_id: 'a', session_id: first.id, text: '30 minutes in one sitting' },
      { id: 'haul-25', kind: 'haul', value: 25, date: '2025-02-01', book_id: 'a', session_id: first.id, text: '25 pages in one sitting' },
    ]);
  });
  // A finished book with no sessions (a Goodreads import) still counts toward the books-finished ladder,
  // but earns no session badges and no finished-book page of its own.
  test('nothing read, nothing earned but the books-finished count', () => {
    expect(earned(lib([book('a', { finished: '2025-01-01' })], [])).map((e) => e.id)).toEqual(['books-1']);
  });
});

describe('yearReview', () => {
  test('top book and top author by pages that year', () => {
    const a = book('a', { author: 'X' });
    const b = book('b', { author: 'Y' });
    const c = book('c', { author: 'Y' });
    const r = yearReview(lib([a, b, c], [sess('a', '2025-01-01', 50, 3000), sess('b', '2025-01-02', 30, 1800), sess('c', '2025-01-03', 30, 1800)]), '2025');
    expect(r.topBook).toEqual([a, 50]);
    expect(r.topAuthor).toEqual(['Y', 60]);
  });
  test('other years do not count', () => {
    const a = book('a');
    const r = yearReview(lib([a, book('b')], [sess('a', '2025-01-01', 10, 600), sess('b', '2024-12-31', 99, 600)]), '2025');
    expect(r.topBook).toEqual([a, 10]);
    expect(r.pages).toBe(10);
  });
  test('sessions for a deleted book still count toward pages but not the top book', () => {
    const r = yearReview(lib([], [sess('gone', '2025-01-01', 10, 600)]), '2025');
    expect(r.pages).toBe(10);
    expect(r.topBook).toBeNull();
    expect(r.topAuthor).toBeNull();
  });
  test('a book with no author can be the top book but not the top author', () => {
    const a = book('a', { author: '' });
    const r = yearReview(lib([a], [sess('a', '2025-01-01', 10, 600)]), '2025');
    expect(r.topBook).toEqual([a, 10]);
    expect(r.topAuthor).toBeNull();
  });
});
