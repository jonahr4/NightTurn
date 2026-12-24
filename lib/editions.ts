// Choosing your edition of a book you already have.
import type { Card } from './catalog';
import { to13, valid10, valid13 } from './isbn';
import type { Book } from './types';

/** An ISBN typed by the reader, as its 13 digits. Hyphens and spaces are fine; ISBN-10 is converted. */
export function readTypedIsbn(input: string): string {
  const d = String(input ?? '').replace(/[\s-]/g, '').toUpperCase();
  if (!d) throw new Error('Type the ISBN from the back of the book or the copyright page.');
  if (!/^(\d{13}|\d{9}[\dX])$/.test(d)) throw new Error('An ISBN has 10 or 13 digits.');
  if (d.length === 13 && valid13(d)) return d;
  if (d.length === 10 && valid10(d)) return to13(d)!;
  throw new Error('That ISBN has a typo. Check the digits against the book.');
}

/** The catalogue card a book on your shelf stands for, so an edition can be applied to it. */
export function cardOf(book: Book, work = book.meta?.work ?? ''): Card {
  const m = book.meta ?? {};
  return {
    work, title: book.title, author: book.author, series: book.series ?? null, subjects: m.subjects ?? [], author_keys: m.author_keys ?? [],
    year: m.year ?? 0, pages: 0, rating: m.rating ?? 0, ratings_count: m.ratings_count ?? 0, readers: 0, editions: 0, coverId: null,
    edition: '', isbn: '', languages: [], foreign: false, series_key: m.series_key ?? '',
  };
}
