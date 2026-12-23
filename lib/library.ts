// Catalogue lookups that end in a change to the library.
import { coverRef, createCatalog, type Card, type Edition } from './catalog';
import { cleanCover, uid } from './clean';
import { dayOf } from './dates';
import { one, run } from './db/driver';
import { addBook, enrichBook, setEdition, setSetting, updateBook, type Found } from './db/write';
import { match, ownedBook } from './discover';
import { keepCover } from './covers';
import { rankRatings } from './google';
import { act, database, useStore } from './store';
import type { BookMeta, Shelf } from './types';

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
  };
};

async function record(card: Card, edition?: Edition) {
  // Details are a bonus: with a patchy connection the card itself is enough.
  const full = await catalog.detail(card.work).catch(() => null);
  // The work's details, but the card's own printing (a scanned ISBN's edition, publisher and ratings).
  const c = { ...card, ...(full || {}), isbn: card.isbn || full?.isbn || '', edition: card.edition || full?.edition || '', publisher: card.publisher || full?.publisher };
  // A chosen or scanned printing keeps its own cover. Otherwise the publisher's artwork (Apple Books, then Google),
  // and only then Open Library's.
  const best = edition ? '' : cleanCover(await catalog.bestCover(c));
  const cover = (edition && coverRef(edition)) || best || coverRef(card) || coverRef(c);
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

/** One tap: the book lands on a shelf with its cover and details. */
export async function addFromCatalog(card: Card, edition: Edition | undefined = card.exact, shelf: Shelf = 'want'): Promise<string | null> {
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
        series: r.series ?? undefined,
        meta: { ...r.meta, pages_estimated: !edition?.pages && r.pages > 0 },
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
      const cover = found && !book.cover ? cleanCover(await catalog.bestCover(found)) || coverRef(found) : '';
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

/** 2: Apple Books, then Google, then Open Library. Raising it walks every shelved book through the new order once. */
export const COVERS_VERSION = 2;
let refreshing = false;
/**
 * Bring every shelved book's cover up to the current default order, one book every few seconds (Apple answers
 * about 20 lookups a minute). Only the cover changes. A book neither store lists keeps the cover it has. Offline,
 * or interrupted, it starts over next launch; lookups already made come from the cache.
 */
export async function refreshCovers(pause = 3000, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))) {
  if (refreshing || (useStore.getState().lib.settings.covers_v ?? 0) >= COVERS_VERSION) return;
  refreshing = true;
  try {
    let unknown = false;
    for (const { id } of useStore.getState().lib.books) {
      const book = useStore.getState().lib.books.find((b) => b.id === id);
      if (!book) continue;
      const best = await catalog.bestCover({ title: book.title, author: book.author }, true);
      if (best === null) unknown = true;
      else if (cleanCover(best) && best !== book.cover) {
        act((db) => updateBook(db, id, { cover: best }));
        keepCover(best);
      }
      await wait(pause);
    }
    if (!unknown) act((db) => setSetting(db, 'covers_v', COVERS_VERSION));
  } catch {
    // A book vanished meanwhile, or the database was busy: next launch.
  } finally {
    refreshing = false;
  }
}

/** Use one of the book's official published covers. Only the cover changes: pages, progress and history stay as they are. */
export function useOfficialCover(bookId: string, cover: string) {
  act((db) => updateBook(db, bookId, { cover }));
  keepCover(cover);
}
