// Catalogue lookups that end in a change to the library.
import { coverRef, createCatalog, type Card, type Edition } from './catalog';
import { uid } from './clean';
import { dayOf } from './dates';
import { one, run } from './db/driver';
import { addBook, chooseCover, enrichBook, setEdition, type Found } from './db/write';
import { match, ownedBook } from './discover';
import { keepCover } from './covers';
import { rankRatings } from './google';
import { act, database, useStore } from './store';
import { coverKey, createDefaultCovers, useDefaultCoverFrom, type CoverAsk } from './defaultCovers';
import type { Book, BookMeta, Shelf } from './types';

export const catalog = createCatalog({
  cache: {
    get: (url) => one<{ body: string; at: number }>(database(), 'SELECT body, at FROM catalog_cache WHERE url = ?', [url]),
    set: (url, body, at) => {
      run(database(), 'INSERT OR REPLACE INTO catalog_cache (url, body, at) VALUES (?,?,?)', [url, body, at]);
      run(database(), 'DELETE FROM catalog_cache WHERE at < ?', [at - 60 * 864e5]);
    },
  },
});

const metaFrom = (c: Card, edition?: Edition): BookMeta => {
  // The most-rated source, named, so the book page can say whose readers these are.
  const top = c.ratings?.[0];
  return {
  work: c.work,
  edition: edition?.key || c.edition,
  isbn: edition?.isbn || c.isbn,
  year: c.year,
  publisher: edition?.publisher || c.publisher || '',
  description: c.description || '',
  subjects: c.subjects,
  author_keys: c.author_keys,
  rating: top?.average ?? c.rating,
  ratings_count: top?.count ?? c.ratings_count,
  rating_source: top?.source ?? (c.rating ? 'Open Library' : undefined),
  series_key: c.series_key,
  // A chosen edition (picked, or the one scanned) brings its own cover in place of the default.
  cover_chosen: !!edition && !!coverRef(edition),
  };
};

async function record(card: Card, edition?: Edition) {
  // Details are a bonus: with a patchy connection the card itself is enough.
  const full = await catalog.detail(card.work).catch(() => null);
  // The work's details, but the card's own printing (a scanned ISBN's edition, publisher and ratings).
  const c = { ...card, ...(full || {}), isbn: card.isbn || full?.isbn || '', edition: card.edition || full?.edition || '', publisher: card.publisher || full?.publisher };
  // A chosen or scanned printing's own cover. Otherwise the book shows its default (defaultCovers.ts), and this
  // Open Library picture stands in only when no store has one.
  const cover = (edition && coverRef(edition)) || coverRef(card) || coverRef(c);
  return {
    meta: metaFrom({ ...c, ratings: rankRatings([...(card.ratings ?? []), ...(full?.ratings ?? [])]) }, edition),
    series: card.series || c.series,
    pages: edition?.pages || card.pages || c.pages || 0,
    cover,
    title: card.title || c.title,
    author: card.author || c.author,
  };
}

const adding = new Set<string>();

/** One tap: the book lands on a shelf with its cover and details, starred if asked. On Read, it was finished today. */
export async function addFromCatalog(card: Card, edition: Edition | undefined = card.exact, shelf: Shelf = 'want', starred = false): Promise<string | null> {
  const owned = ownedBook(useStore.getState().lib.books, card);
  if (owned || adding.has(card.work)) return owned?.id ?? null;
  adding.add(card.work);
  try {
    const r = await record(card, edition);
    const id = uid('b');
    act((db) =>
      addBook(db, {
        id,
        title: r.title,
        author: r.author,
        total_pages: r.pages,
        cover: r.cover,
        shelf,
        added: dayOf(),
        finished: shelf === 'read' ? dayOf() : undefined,
        series: r.series ?? undefined,
        meta: { ...r.meta, pages_estimated: !edition?.pages && r.pages > 0, starred },
      }),
    );
    keepCover(r.cover);
    return id;
  } finally {
    adding.delete(card.work);
  }
}

/** Point a shelved book at a chosen edition. */
export async function applyEdition(bookId: string, card: Card, edition?: Edition) {
  const r = await record(card, edition);
  const chosen: Found = { meta: r.meta, cover: r.cover, total_pages: edition?.pages || 0, series: r.series };
  act((db) => setEdition(db, bookId, chosen));
  keepCover(r.cover);
}

let enriching = false;
/**
 * Look up covers and details for books still missing them, a few at a time.
 * Only fills empty fields. A book that found nothing is not asked about for a month.
 */
export async function enrich(limit = 12) {
  if (enriching) return;
  enriching = true;
  try {
    const month = dayOf(Date.now() - 30 * 864e5);
    const books = useStore.getState().lib.books;
    for (const b of books) keepCover(b.cover);
    for (const book of books.filter((b) => !b.meta?.work && !((b.meta?.checked ?? '') >= month)).slice(0, limit)) {
      const found = await match(catalog, book);
      const cover = found && !book.cover ? coverRef(found) : '';
      act((db) =>
        enrichBook(db, book.id, found ? { meta: { ...metaFrom(found), checked: dayOf() }, cover, total_pages: found.pages, series: found.series, author: found.author } : { meta: { checked: dayOf() } }),
      );
      keepCover(cover);
    }
  } catch {
    // Offline, or the book vanished meanwhile: next launch.
  } finally {
    enriching = false;
  }
}

/** Use one of the book's official published covers in place of its default. Only the cover changes: pages, progress and history stay as they are. */
export function useOfficialCover(bookId: string, cover: string) {
  act((db) => chooseCover(db, bookId, cover));
  keepCover(cover);
}

/** Go back to the default cover, the one every other screen shows for this book. */
export function useDefaultCoverAgain(bookId: string) {
  act((db) => chooseCover(db, bookId, null));
}

const shelfAsk = (b: Book): CoverAsk => ({ key: coverKey({ work: b.meta?.work, title: b.title, author: b.author }), title: b.title, author: b.author });

export const defaultCovers = createDefaultCovers({
  load: () => database().getAllSync<{ key: string; cover: string; at: number }>('SELECT key, cover, at FROM default_covers', []),
  save: (key, cover, at) => run(database(), 'INSERT OR REPLACE INTO default_covers (key, cover, at) VALUES (?,?,?)', [key, cover, at]),
  lookup: (b) => catalog.bestCover(b),
  known: (b) => catalog.appleKnown(b),
  // A shelved book's default is copied onto the phone, so the shelves look right offline.
  onFound: (key, cover) => {
    if (useStore.getState().lib.books.some((b) => !b.meta?.cover_chosen && shelfAsk(b).key === key)) keepCover(cover);
  },
});

/** The default cover for one book (see defaultCovers.ts); null asks for nothing. */
export const useDefaultCover = (ask: CoverAsk | null) => useDefaultCoverFrom(defaultCovers, ask);

/** Work out the default of every shelved book that has none yet, behind whatever is on screen. */
export function warmShelves() {
  for (const b of useStore.getState().lib.books) {
    if (b.meta?.cover_chosen) continue;
    const ask = shelfAsk(b);
    const known = defaultCovers.peek(ask.key);
    if (known) keepCover(known);
    else defaultCovers.request(ask, false);
  }
}
