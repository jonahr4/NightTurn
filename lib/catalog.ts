// Open Library (keyless): the only thing this app ever talks to. Answers are cached
// and a stale copy is served when the network is down.
import { splitSeries } from './csv';
import type { Series } from './types';

const HOUR = 36e5;
export const OL = 'https://openlibrary.org';
export const COVERS = 'https://covers.openlibrary.org';
/** Names the app, never the person. */
export const AGENT = 'NightTurn/1.0 (reading app)';
export const coverUrl = (id: number | string, size: 'M' | 'L' = 'M') => `${COVERS}/b/id/${id}-${size}.jpg?default=false`;

const FIELDS =
  'key,title,author_name,author_key,cover_i,first_publish_year,number_of_pages_median,ratings_average,ratings_count,readinglog_count,edition_count,subject,series_name,series_position,series_key,language,editions,editions.key,editions.title,editions.cover_i,editions.isbn,editions.language';

export type Card = {
  work: string;
  title: string;
  author: string;
  author_keys: string[];
  year: number;
  pages: number;
  rating: number;
  ratings_count: number;
  readers: number;
  editions: number;
  coverId: number | null;
  edition: string;
  isbn: string;
  languages: string[];
  foreign: boolean;
  subjects: string[];
  series: Series | null;
  series_key: string;
  publisher?: string;
  description?: string;
  /** The exact printing a scanned or typed ISBN names. Adding the card adds this edition. */
  exact?: Edition;
};

export type Edition = { key: string; title: string; publisher: string; year: string; pages: number; isbn: string; coverId: number | null; format: string; audio: boolean; languages: string[] };

/** One published cover image, and the printing it comes from when that is known. */
export type OfficialCover = { id: number; label: string };

/** The covers of the English print editions (they say which printing), each image once. The work's own covers, which mix in translations, are used only when no edition has one. Bad ids (Open Library uses -1) are dropped. */
export function officialCovers(list: Edition[], workCovers: unknown): OfficialCover[] {
  const seen = new Set<number>();
  const out: OfficialCover[] = [];
  const add = (id: unknown, label: string) => {
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || seen.has(id)) return;
    seen.add(id);
    out.push({ id, label });
  };
  for (const e of list) add(e.coverId, [e.publisher, e.year].filter(Boolean).join(', ') || e.title);
  if (!out.length && Array.isArray(workCovers)) for (const id of workCovers) add(id, '');
  return out;
}

export class Unreachable extends Error {
  constructor() {
    super("Open Library isn't answering. Check the connection and try again.");
  }
}

export type CatalogCache = { get(url: string): { body: string; at: number } | undefined; set(url: string, body: string, at: number): void };

export function createCatalog({ cache, fetcher = fetch, now = Date.now }: { cache: CatalogCache; fetcher?: typeof fetch; now?: () => number }) {
  // At most four requests in flight, to stay a polite client.
  let active = 0;
  const waiting: (() => void)[] = [];
  async function slot<T>(fn: () => Promise<T>): Promise<T> {
    if (active >= 4) await new Promise<void>((r) => waiting.push(r));
    else active++;
    try {
      return await fn();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else active--;
    }
  }

  const request = (url: string) =>
    slot(async () => {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 15000);
      try {
        const res = await fetcher(url, { headers: { 'User-Agent': AGENT, Accept: 'application/json' }, signal: stop.signal });
        if (res.status === 404) return null;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.text();
      } finally {
        clearTimeout(timer);
      }
    });

  async function json(url: string, maxAge: number): Promise<any> {
    const old = cache.get(url);
    if (old && now() - old.at < maxAge) return JSON.parse(old.body);
    try {
      const body = await request(url);
      if (body === null) return null;
      const data = JSON.parse(body);
      cache.set(url, body, now());
      return data;
    } catch {
      if (old) return JSON.parse(old.body);
      throw new Unreachable();
    }
  }

  async function query(params: Record<string, string>, maxAge = 24 * HOUR): Promise<Card[]> {
    const q = Object.entries({ lang: 'en', fields: FIELDS, limit: '24', ...params })
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    const data = await json(`${OL}/search.json?${q}`, maxAge);
    return (data?.docs || []).map(toCard).filter(Boolean) as Card[];
  }

  async function detail(work: string): Promise<Card | null> {
    const [info, ratings, found] = await Promise.all([
      json(`${OL}/works/${work}.json`, 720 * HOUR),
      json(`${OL}/works/${work}/ratings.json`, 168 * HOUR).catch(() => null),
      query({ q: `key:/works/${work}`, limit: '1' }, 168 * HOUR),
    ]);
    if (!info && !found.length) return null;
    const c: Card = found[0] || { ...toCard({ key: `/works/${work}`, title: info.title })! };
    return {
      ...c,
      description: tidy(typeof info?.description === 'string' ? info.description : info?.description?.value),
      subjects: subjectsOf(info?.subjects?.length ? info.subjects : c.subjects),
      rating: ratings?.summary?.average || c.rating || 0,
      ratings_count: ratings?.summary?.count || c.ratings_count || 0,
      coverId: c.coverId || info?.covers?.find((n: number) => n > 0) || null,
    };
  }

  async function editions(work: string): Promise<Edition[]> {
    const data = await json(`${OL}/works/${work}/editions.json?limit=100`, 168 * HOUR);
    const all = ((data?.entries || []).map(toEdition).filter(Boolean) as Edition[]).filter((e) => !e.audio && (e.coverId || e.pages));
    // Untagged editions are often translations: show them only when tagged English ones are scarce.
    const english = all.filter((e) => e.languages.includes('eng'));
    return (english.length >= 3 ? english : all.filter((e) => !e.languages.length || e.languages.includes('eng')))
      .sort((a, b) => score(b) - score(a) || String(b.year).localeCompare(String(a.year)))
      .slice(0, 30);
  }

  /** The book an ISBN names, shown as that exact edition: its cover, page count and publisher. */
  async function byIsbn(isbn: string): Promise<Card | null> {
    const [found, raw] = await Promise.all([query({ q: `isbn:${isbn}`, limit: '1' }), json(`${OL}/isbn/${isbn}.json`, 720 * HOUR).catch(() => null)]);
    const ed = toEdition(raw);
    // The search index lags new printings; the edition record still names its work.
    const work = /OL\d+W/.exec(raw?.works?.[0]?.key || '')?.[0];
    const c = found[0] || (work ? await detail(work).catch(() => null) : null);
    if (!c) return null;
    if (!ed) return { ...c, isbn, publisher: '' };
    const exact = { ...ed, isbn };
    return { ...c, isbn, edition: ed.key, pages: ed.pages || c.pages, coverId: ed.coverId || c.coverId, publisher: ed.publisher, exact };
  }

  /** One printed edition by its ISBN, and the work it belongs to. */
  async function editionByIsbn(isbn: string): Promise<{ work: string; edition: Edition } | null> {
    const raw = await json(`${OL}/isbn/${isbn}.json`, 720 * HOUR);
    const edition = toEdition(raw);
    if (!edition) return null;
    return { work: /OL\d+W/.exec(raw.works?.[0]?.key || '')?.[0] || '', edition: { ...edition, isbn: edition.isbn || isbn } };
  }

  /** Every official published cover of a work's English editions. One per image, never an upload. */
  async function covers(work: string): Promise<OfficialCover[]> {
    const [list, info] = await Promise.all([editions(work), json(`${OL}/works/${work}.json`, 720 * HOUR).catch(() => null)]);
    return officialCovers(list, info?.covers);
  }

  /** What people are reading on Open Library this week: its public trending list. Refreshed every few hours. */
  async function trending(limit = 30): Promise<Card[]> {
    const data = await json(`${OL}/trending/weekly.json?limit=${limit}`, 6 * HOUR);
    return (data?.works || []).map(toCard).filter(Boolean) as Card[];
  }

  return { query, detail, editions, byIsbn, editionByIsbn, covers, trending };
}

export type Catalog = ReturnType<typeof createCatalog>;

const score = (e: Edition) => (e.coverId ? 4 : 0) + (e.pages ? 3 : 0) + (e.languages.includes('eng') ? 2 : 0) + (e.isbn ? 1 : 0);

function toEdition(e: any): Edition | null {
  if (!e?.key) return null;
  return {
    key: e.key.split('/').pop(),
    title: e.title || '',
    publisher: e.publishers?.[0] || '',
    year: /\d{4}/.exec(e.publish_date || '')?.[0] || '',
    pages: e.number_of_pages > 0 ? e.number_of_pages : 0,
    isbn: e.isbn_13?.[0] || e.isbn_10?.[0] || '',
    coverId: e.covers?.find((n: number) => n > 0) || null,
    format: e.physical_format || '',
    audio: /audio|mp3|\bcd\b/i.test(e.physical_format || ''),
    languages: (e.languages || []).map((l: any) => l.key.split('/').pop()),
  };
}

/** One search hit, reduced to what a card needs. */
export function toCard(d: any): Card | null {
  const work = /OL\d+W/.exec(d.key || '')?.[0];
  if (!work || !d.title) return null;
  const ed = d.editions?.docs?.[0];
  // A work filed under its original-language title is shown by its English edition's.
  const english = ed?.language?.includes('eng');
  const words = (t: unknown): string[] => String(t || '').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [];
  const translated = english && ed.title && !words(ed.title).some((w: string) => words(d.title).includes(w));
  const { title, series: inTitle } = splitSeries(translated ? ed.title : d.title);
  const tagged = (d.subject || []).find((s: string) => /^series:/i.test(s))?.slice(7).replaceAll('_', ' ');
  const series = d.series_name?.[0] ? { name: d.series_name[0], position: Number(d.series_position?.[0]) || null } : inTitle || (tagged ? { name: tagged, position: null } : null);
  const isbns: string[] = ed?.isbn || [];
  return {
    work,
    title,
    author: (d.author_name || []).slice(0, 2).join(', '),
    author_keys: (d.author_key || []).slice(0, 4),
    year: d.first_publish_year || 0,
    pages: d.number_of_pages_median || 0,
    rating: d.ratings_average || 0,
    ratings_count: d.ratings_count || 0,
    readers: d.readinglog_count || 0,
    editions: d.edition_count || 0,
    coverId: ed?.cover_i || d.cover_i || null,
    edition: ed?.key?.split('/').pop() || '',
    isbn: isbns.find((x) => x.length === 13) || isbns[0] || '',
    languages: d.language || [],
    foreign: !!ed && !english,
    subjects: subjectsOf(d.subject),
    series,
    series_key: d.series_key?.[0] || '',
  };
}

const JUNK = /^(fiction|general|large type books|large print|new york times|nyt:|series:|franchise:|form:|collectionid|reading level|accessible book|protected daisy|in library|lending library|open library|internet archive|overdrive|long now|award:|amerikanisches|roman\b)|bestseller|reviewed|=|textbooks|translations/i;

export function subjectsOf(raw: unknown[] = []): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const s = String(item).replace(/^genre:/i, '').replace(/^fiction[,/]\s*/i, '').replace(/,\s*(general|fiction)$/i, '').trim();
    const k = s.toLowerCase();
    if (!s || s.length > 40 || JUNK.test(s) || /[^\x20-\x7e]/.test(s) || seen.has(k)) continue;
    seen.add(k);
    out.push(s);
  }
  return out.slice(0, 16);
}

function tidy(text: unknown) {
  return String(text || '')
    .split(/\n\s*-{4,}/)[0]
    .replace(/\(\[?source\]?[^)]*\)\)?/gi, '')
    .replace(/\[([^\]]+)\]\[\d+\]|\[([^\]]+)\]\([^)]*\)/g, '$1$2')
    .replace(/^\s*\[\d+\]:.*$/gm, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 3500);
}
