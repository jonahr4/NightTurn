// What the app says about a book before you have read any of it. A book on a shelf and a catalogue
// book are stored differently; both become this, so their pages show the same facts.
import type { Card, Edition } from './catalog';
import type { Book, Series } from './types';

export type BookInfo = {
  title: string;
  /** Every author, comma-separated. */
  author: string;
  /** The first author's Open Library key, which opens their books. '' when it is not known. */
  authorKey: string;
  series: Series | null;
  /** The most-rated source's readers. */
  rating: { average: number; count: number; source: string } | null;
  description: string;
  year: number;
  publisher: string;
  isbn: string;
  subjects: string[];
};

export function infoOfBook(b: Book): BookInfo {
  const m = b.meta ?? {};
  return {
    title: b.title,
    author: b.author,
    authorKey: m.author_keys?.[0] ?? '',
    series: b.series ?? null,
    rating: m.rating ? { average: m.rating, count: m.ratings_count ?? 0, source: m.rating_source ?? 'Open Library' } : null,
    description: m.description ?? '',
    year: m.year ?? 0,
    publisher: m.publisher ?? '',
    isbn: m.isbn ?? '',
    subjects: m.subjects ?? [],
  };
}

/** `edition` is the printing in hand (scanned or picked): its publisher and ISBN are the ones the book would be added with. */
export function infoOfCard(c: Card, edition: Edition | null = c.exact ?? null): BookInfo {
  const top = c.ratings?.[0];
  const average = top?.average ?? c.rating;
  return {
    title: c.title,
    author: c.author,
    authorKey: c.author_keys[0] ?? '',
    series: c.series,
    rating: average ? { average, count: top?.count ?? c.ratings_count, source: top?.source ?? 'Open Library' } : null,
    description: c.description ?? '',
    year: c.year,
    publisher: edition?.publisher || c.publisher || '',
    isbn: edition?.isbn || c.isbn,
    subjects: c.subjects,
  };
}
