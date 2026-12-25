// Sorting and filtering a shelf (Books tab), modelled on Goodreads' My Books logic.
import { describe, expect, test } from '@jest/globals';
import { arrangeShelf, defaultView, filterCount, orderWords, pickSort, readYears } from '../lib/shelf';
import type { Book } from '../lib/types';

const book = (id: string, over: Partial<Book> = {}): Book => ({ id, title: id, author: 'A Writer', total_pages: 300, current_page: 0, shelf: 'read', rating: 0, cover: '', target_date: '', added: '2026-01-01', finished: '', ...over });

const shelf = [
  book('The Hobbit', { author: 'J.R.R. Tolkien', finished: '2025-12-28', rating: 5, total_pages: 310, meta: { year: 1937, rating: 4.3 } }),
  book('Dune', { author: 'Frank Herbert', finished: '2026-03-14', rating: 5, total_pages: 604, meta: { year: 1965 }, series: { name: 'Dune', position: 1 } }),
  book('Sapiens', { author: 'Yuval Noah Harari', finished: '2026-09-05', rating: 3, total_pages: 456, meta: { year: 2011, rating: 4.4 } }),
  book('Steve Jobs', { author: 'Walter Isaacson', finished: '2024-11-10', rating: 0, total_pages: 0 }),
];
const ids = (list: Book[]) => list.map((b) => b.id);

describe('sorting', () => {
  test('each shelf starts on its own default: Read by date read, newest first', () => {
    expect(defaultView('read')).toMatchObject({ sort: 'read', order: 'desc' });
    expect(defaultView('want').sort).toBe('added');
    expect(defaultView('current').sort).toBe('activity');
    expect(ids(arrangeShelf(shelf, defaultView('read')))).toEqual(['Sapiens', 'Dune', 'The Hobbit', 'Steve Jobs']);
  });

  test('picking the same sort again reverses it, as on Goodreads', () => {
    const v = pickSort(defaultView('read'), 'read');
    expect(v.order).toBe('asc');
    expect(ids(arrangeShelf(shelf, v))).toEqual(['Steve Jobs', 'The Hobbit', 'Dune', 'Sapiens']);
    expect(pickSort(v, 'title')).toMatchObject({ sort: 'title', order: 'asc' });
  });

  test('title ignores a leading article; author sorts by surname', () => {
    expect(ids(arrangeShelf(shelf, pickSort(defaultView('read'), 'title')))).toEqual(['Dune', 'The Hobbit', 'Sapiens', 'Steve Jobs']);
    expect(ids(arrangeShelf(shelf, pickSort(defaultView('read'), 'author')))).toEqual(['Sapiens', 'Dune', 'Steve Jobs', 'The Hobbit']);
  });

  test('books missing the sorted value go last whichever way it runs', () => {
    const pages = pickSort(defaultView('read'), 'pages');
    expect(ids(arrangeShelf(shelf, pages))).toEqual(['Dune', 'Sapiens', 'The Hobbit', 'Steve Jobs']);
    expect(ids(arrangeShelf(shelf, pickSort(pages, 'pages')))).toEqual(['The Hobbit', 'Sapiens', 'Dune', 'Steve Jobs']);
    expect(ids(arrangeShelf(shelf, pickSort(defaultView('read'), 'readers')))).toEqual(['Sapiens', 'The Hobbit', 'Dune', 'Steve Jobs']);
  });

  test('last read follows the newest session, then the date added', () => {
    const reading = [book('a', { shelf: 'current', added: '2026-05-01' }), book('b', { shelf: 'current', added: '2026-01-01' })];
    expect(ids(arrangeShelf(reading, defaultView('current'), [{ book_id: 'b', at: '2026-06-01T22:00:00Z' }]))).toEqual(['b', 'a']);
  });

  test('order is said in words that fit the sort', () => {
    expect(orderWords('title', 'asc')).toBe('A to Z');
    expect(orderWords('pages', 'desc')).toBe('Longest first');
    expect(orderWords('read', 'desc')).toBe('Newest first');
  });
});

describe('filters', () => {
  test('year read, my rating and length narrow the list and are counted', () => {
    expect(readYears(shelf)).toEqual(['2026', '2025', '2024']);
    const v = { ...defaultView('read'), year: '2026' };
    expect(ids(arrangeShelf(shelf, v))).toEqual(['Sapiens', 'Dune']);
    expect(ids(arrangeShelf(shelf, { ...v, stars: '4' }))).toEqual(['Dune']);
    expect(ids(arrangeShelf(shelf, { ...defaultView('read'), stars: 'unrated' }))).toEqual(['Steve Jobs']);
    expect(ids(arrangeShelf(shelf, { ...defaultView('read'), length: 'long' }))).toEqual(['Dune']);
    expect(filterCount({ ...v, stars: '4', length: 'short' })).toBe(3);
    expect(filterCount(defaultView('read'))).toBe(0);
  });
});
