// Search, browse, recommendations from the shelves, and filling in missing details.
import type { Card, Catalog } from './catalog';
import { bookKey } from './csv';
import { dayOf } from './dates';
import type { Book, Library, Shelf } from './types';

export const GENRES: [string, string][] = [
  ['science_fiction', 'Sci-fi'], ['fantasy', 'Fantasy'], ['dystopias', 'Dystopia'], ['thriller', 'Thriller'], ['mystery', 'Mystery'],
  ['biography', 'Biography'], ['memoir', 'Memoir'], ['history', 'History'], ['historical_fiction', 'Historical'], ['literary_fiction', 'Literary'],
  ['horror', 'Horror'], ['romance', 'Romance'], ['science', 'Science'], ['business', 'Business'], ['philosophy', 'Philosophy'], ['classic_literature', 'Classics'],
];
export type Sort = 'popular' | 'rated' | 'new';
const SORTS: Record<Sort, string> = { popular: 'readinglog', rated: 'rating', new: 'new' };

const BUNDLES = /\b(box(ed)? ?set|books? set|books? collection|collection set|omnibus|bundle|\d+[- ]books?|vol(ume)?s?\.? ?\d+ ?[-–] ?\d+|summary|study guide|sparknotes|workbook|coloring)\b|\bseries set\b/i;
const plain = (s: string) => bookKey(s.split(/[:(]/)[0], '');
const surname = (author: string) => bookKey(String(author).split(',')[0].trim().split(/\s+/).pop() || '', '');
const quote = (s: string) => `"${String(s).replace(/["\\]/g, ' ').trim()}"`;

export type Shown = Card & { owned?: { id: string; shelf: Shelf } };

/** The book on the shelves matching a catalogue card, if any. */
export function ownedBook(books: Book[], c: Pick<Card, 'work' | 'title' | 'author'>): Book | undefined {
  return books.find((b) => b.meta?.work === c.work || (plain(b.title) === plain(c.title) && surname(b.author) === surname(c.author)));
}

/** Marks what is already on a shelf, and drops bundles and repeat listings. */
export function shelve(cards: Card[], lib: Library, { hideOwned = false, seen = new Set<string>() } = {}): Shown[] {
  const hidden = new Set(lib.hidden);
  const out: Shown[] = [];
  for (const c of cards) {
    if (BUNDLES.test(c.title) || c.title.split(' / ').length > 1) continue;
    const name = `${plain(c.title)}${surname(c.author)}`;
    const owned = ownedBook(lib.books, c);
    if (seen.has(name) || seen.has(c.work)) continue;
    if (hideOwned && (owned || hidden.has(c.work))) continue;
    seen.add(name);
    seen.add(c.work);
    out.push(owned ? { ...c, owned: { id: owned.id, shelf: owned.shelf } } : c);
  }
  return out;
}

const english = (c: Card) => c.languages.includes('eng') && !c.foreign;

// The catalogue's fuzzy matching can pad good results with unrelated ones.
function relevant(cards: Card[], q: string) {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  const hits = (c: Card) => words.filter((w) => `${c.title} ${c.author} ${c.series?.name || ''}`.toLowerCase().includes(w)).length;
  return cards.some((c) => words.length && hits(c) === words.length) ? cards.filter((c) => hits(c) > 0) : cards;
}

export async function search(catalog: Catalog, lib: Library, text: string, page = 1): Promise<Shown[]> {
  const q = String(text || '').trim().slice(0, 120);
  if (q.length < 2) return [];
  const digits = q.replace(/[\s-]/g, '');
  if (/^(\d{9}[\dXx]|97[89]\d{10})$/.test(digits)) {
    const hit = await catalog.byIsbn(digits.toUpperCase());
    return hit ? shelve([hit], lib) : [];
  }
  const found = relevant(await catalog.query({ q, page: String(page) }), q);
  // English books only, unless the search finds nothing else (someone looking for a title in another language).
  const inEnglish = found.filter(english);
  return shelve(inEnglish.length ? inEnglish : found, lib);
}

export async function browse(catalog: Catalog, lib: Library, { subject, author, sort = 'popular', page = 1 }: { subject?: string; author?: string; sort?: Sort; page?: number }): Promise<Shown[]> {
  let q: string;
  if (author && /^OL\d+A$/.test(author)) q = `author_key:${author}`;
  else if (subject) q = `subject_key:${quote(subject.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 60))} language:eng`;
  else return [];
  let cards = await catalog.query({ q, sort: SORTS[sort], page: String(page), limit: '30' });
  // A single five-star vote should not top a "best rated" list.
  if (sort === 'rated' && !author) cards = cards.filter((c) => c.ratings_count >= 10);
  if (sort === 'new') cards = cards.filter((c) => c.coverId && c.year <= Number(dayOf().slice(0, 4)));
  return shelve(cards.filter(english), lib);
}

/** How much each shelved book says about taste. Books rated 1 or 2 stars do not count. */
export function weight(lib: Library, b: Book) {
  if (b.rating && b.rating <= 2) return 0;
  const read = lib.sessions.some((l) => l.book_id === b.id);
  const base = b.shelf === 'read' ? 3 : b.shelf === 'current' ? (read ? 3 : 2) : 1;
  return base + (b.rating >= 4 ? (b.rating - 3) * 3 : 0);
}

const GENRE_WORDS = /science fiction|fantasy|dystop|thriller|myster|biograph|memoir|history|historical|horror|romance|adventure|philosoph|psycholog|space|war\b|politic|crime|science|business|economics|self-help|classic/i;
export function rankSubjects(subjects: string[]) {
  const ok = subjects.filter((s) => !s.includes(',') && s.split(' ').length <= 4 && !/aspects|social life|customs|imaginary|\(/i.test(s));
  // Catalogue headings bury "memoir" in long forms, and it says far more than "biography".
  const memoir = subjects.some((s) => /memoir/i.test(s)) ? ['memoir'] : [];
  return [...memoir, ...ok.filter((s) => GENRE_WORDS.test(s) && !(memoir.length && /memoir/i.test(s))), ...ok.filter((s) => !GENRE_WORDS.test(s))].slice(0, 3);
}

export type PickSection = { kind: 'popular' | 'series' | 'author' | 'subject'; title: string; why: string; cards: Shown[] };

/** Popular right now: Open Library's most-read this week, in English, with a cover, minus what is already shelved or hidden. */
export async function popularNow(catalog: Catalog, lib: Library): Promise<PickSection> {
  const cards = (await catalog.trending()).filter((c) => english(c) && c.coverId);
  return { kind: 'popular', title: 'Popular right now', why: 'What readers on Open Library are reading this week.', cards: shelve(cards, lib, { hideOwned: true }).slice(0, 12) };
}

export async function forYou(catalog: Catalog, lib: Library): Promise<{ sections: PickSection[]; partial: boolean }> {
  const liked = lib.books.map((b) => ({ b, w: weight(lib, b) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w);
  const jobs: (() => Promise<PickSection>)[] = [];

  // 1. Next in a series already started.
  const series = new Map<string, { name: string; key: string; at: number }>();
  for (const { b } of liked) {
    if (!b.series || b.shelf === 'want') continue;
    const s = series.get(b.series.name) || { name: b.series.name, key: '', at: 0 };
    s.at = Math.max(s.at, b.series.position || 0);
    s.key ||= b.meta?.series_key || '';
    series.set(b.series.name, s);
  }
  for (const s of [...series.values()].slice(0, 3)) {
    jobs.push(async () => {
      const q = s.key ? `series_key:${s.key}` : `series_name:${quote(s.name)}`;
      const cards = await catalog.query({ q, limit: '30' });
      const later = cards.filter((c) => (c.series?.position ?? 0) > s.at).sort((a, b) => a.series!.position! - b.series!.position!);
      const owned = lib.books.filter((b) => b.series?.name === s.name && (b.series.position ?? 0) > s.at && b.shelf === 'want').map((b) => `${b.title} is already on your list.`)[0] || '';
      return { kind: 'series', title: `Next in ${s.name}`, why: `You're up to book ${s.at || 1}. ${owned}`.trim(), cards: later };
    });
  }

  // 2. More by authors read and rated.
  const authors = new Map<string, { key: string; name: string; w: number; rating: number; titles: string[]; shelf: Shelf }>();
  for (const { b, w } of liked) {
    const key = b.meta?.author_keys?.[0];
    if (!key) continue;
    const a = authors.get(key) || { key, name: b.author.split(',')[0], w: 0, rating: 0, titles: [], shelf: b.shelf };
    a.w += w;
    a.rating = Math.max(a.rating, b.rating);
    a.titles.push(b.title);
    authors.set(key, a);
  }
  for (const a of [...authors.values()].sort((x, y) => y.w - x.w).slice(0, 3)) {
    jobs.push(async () => {
      const cards = await catalog.query({ q: `author_key:${a.key}`, sort: 'readinglog', limit: '30' });
      // Co-written anthologies are a weak match for "more by this author".
      const own = cards.filter((c) => c.author_keys[0] === a.key && c.author_keys.length < 3 && english(c) && c.coverId);
      const why = a.rating >= 4 ? `You gave ${a.titles[0]} ${a.rating} stars.` : a.shelf === 'want' ? `${a.titles[0]} is on your list.` : `You're reading or have read ${a.titles[0]}.`;
      return { kind: 'author', title: `More by ${a.name}`, why, cards: own };
    });
  }

  // 3. Similar subjects to what has been finished or is being read.
  const sources = liked.filter((x) => x.b.meta?.subjects?.length);
  const read = sources.filter((x) => x.b.shelf !== 'want');
  for (const { b } of read.length ? [...read.slice(0, 2), ...sources.filter((x) => x.b.shelf === 'want').slice(0, 1)] : sources.slice(0, 2)) {
    const subjects = rankSubjects(b.meta!.subjects!);
    if (!subjects.length) continue;
    jobs.push(async () => {
      const mine = new Set(b.meta!.author_keys || []);
      let cards: Card[] = [];
      let used: string[] = [];
      // Two shared subjects make a closer match; fall back to one if that finds little.
      for (const pick of [subjects.slice(0, 2), subjects.slice(0, 1), subjects.slice(1, 2)]) {
        if (!pick.length) continue;
        const q = `${pick.map((s) => `subject:${quote(s)}`).join(' AND ')} language:eng`;
        const found = (await catalog.query({ q, sort: 'readinglog', limit: '40' })).filter(
          (c) => !c.author_keys.some((k) => mine.has(k)) && c.coverId && c.rating >= 3.6 && c.ratings_count >= 5 && english(c),
        );
        if (found.length > cards.length) {
          cards = found;
          used = pick;
        }
        if (cards.length >= 6) break;
      }
      const verb = b.shelf === 'current' ? "Because you're reading" : b.shelf === 'read' ? 'Because you read' : 'Because you want to read';
      return { kind: 'subject', title: `${verb} ${b.title}`, why: `Shares ${used.join(' and ').toLowerCase()}.`, cards };
    });
  }

  const results = await Promise.allSettled(jobs.map((j) => j()));
  const failed = results.filter((r) => r.status === 'rejected');
  if (results.length && failed.length === results.length) throw failed[0].reason;
  const sections: PickSection[] = [];
  const seen = new Set<string>();
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const cards = shelve(r.value.cards, lib, { hideOwned: true, seen }).slice(0, 10);
    if (cards.length) sections.push({ ...r.value, cards });
  }
  return { sections, partial: failed.length > 0 };
}

/** Changes only when the shelves do, so picks can be reused until then. */
export const shelfSignature = (lib: Library) => JSON.stringify(lib.books.map((b) => [b.id, b.shelf, b.rating, b.series?.position, b.meta?.work]));

/** The catalogue record for a book already shelved, or null if nothing matches closely. */
export async function match(catalog: Catalog, book: Book): Promise<Card | null> {
  if (book.meta?.work) return catalog.detail(book.meta.work);
  if (book.meta?.isbn) {
    const hit = await catalog.byIsbn(book.meta.isbn);
    if (hit) {
      const full = await catalog.detail(hit.work);
      return full && { ...full, isbn: hit.isbn, edition: hit.edition, coverId: hit.coverId, cover: hit.cover, pages: hit.pages, publisher: hit.publisher, ratings: hit.ratings };
    }
  }
  const title = book.title.split(':')[0];
  const found = await catalog.query({ q: `title:${quote(title)}${book.author ? ` author:${quote(book.author)}` : ''}`, limit: '10' });
  // Strict on purpose: no cover is better than the wrong book's cover.
  const same = found.filter((c) => plain(c.title) === plain(book.title) && (!book.author || surname(c.author.split(',')[0]) === surname(book.author)));
  if (!same.length) return null;
  const best = same.sort((a, b) => (b.coverId ? 1e6 : 0) + b.editions - ((a.coverId ? 1e6 : 0) + a.editions))[0];
  const full = await catalog.detail(best.work);
  return full && { ...full, pages: best.pages || full.pages, coverId: best.coverId || full.coverId, series: best.series || full.series, series_key: best.series_key || full.series_key };
}
