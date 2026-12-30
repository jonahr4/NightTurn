// Book data. Open Library (keyless) is the catalogue: works, editions, series, subjects.
// Google Books fills its gaps: the exact printing behind a scanned ISBN, that printing's cover
// when Open Library has none, and a second, labelled set of reader ratings. A book's default cover is the publisher's
// artwork from Apple Books, else Google's, and only then Open Library's (often a photo of a used copy): see
// defaultCovers.ts.
// Answers are cached and a stale copy is served when the network is down.
import { appleSearchUrl, toAppleBooks } from './apple';
import { bookKey, splitSeries } from './csv';
import { englishPart } from './english';
import { GOOGLE_API, googleCoverUrl, googleKey, imageSize, isGooglePlaceholder, rankRatings, starCounts, toVolume, toVolumes, volumesUrl, type SourceRating, type Volume } from './google';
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
  /** The exact printing's cover when it is not an Open Library image ('gb:<ISBN-13>'). Wins over coverId. */
  cover?: string;
  /** Reader ratings by source, most-rated first. Only on looked-up details and ISBN hits. */
  ratings?: SourceRating[];
  /** Open Library's star counts, 1 star first. */
  stars?: number[] | null;
};

export type Edition = {
  key: string;
  title: string;
  publisher: string;
  year: string;
  pages: number;
  isbn: string;
  coverId: number | null;
  format: string;
  audio: boolean;
  languages: string[];
  /** Google's cover of this printing ('gb:<ISBN-13>'), for editions Open Library has no image of. */
  cover?: string;
};

/** The stored form of what a card or edition shows as its cover: '' when there is none. */
export const coverRef = (x: { cover?: string; coverId: number | null }) => x.cover || (x.coverId ? `ol:${x.coverId}` : '');

/**
 * What to show as a cover, best first. A printing with an ISBN shows the publisher's image from Google (sharper, and
 * never a photo of someone's copy with a price sticker), with Open Library's image of it as the fallback for when
 * Google has none. Display only: books store one cover (coverRef).
 */
export function shownCover(x: { cover?: string; coverId: number | null; isbn?: string }): { cover: string; fallback: string } {
  const ol = x.coverId ? `ol:${x.coverId}` : '';
  const cover = x.cover || (x.isbn ? `gb:${x.isbn}` : '') || ol;
  return { cover, fallback: cover === ol ? '' : ol };
}

/**
 * How a catalogue card is drawn. A card for one exact printing (a scanned ISBN) shows that printing's cover; any other
 * shows the book's default cover (looked up by work, see defaultCovers.ts), with its Open Library picture until then.
 */
export const cardCover = (c: Card) =>
  c.exact ? { title: c.title, author: c.author, fixed: true, ...shownCover(c) } : { title: c.title, author: c.author, work: c.work, cover: coverRef(c) };

/** Google-only works and editions carry this prefix in place of an Open Library key. */
export const GB = 'gb_';
export const isGoogleRef = (key: string) => key.startsWith(GB);

/** One published cover image, and the printing it comes from when that is known. */
export type OfficialCover = { cover: string; label: string; isbn?: string };

const label = (e: Edition) => [e.publisher, e.year].filter(Boolean).join(', ') || e.title;

/**
 * Every real cover of the English print editions, each image once: Open Library's images first, then Google's
 * for the printings Open Library has no image of. The work's own covers, which mix in translations, are used only
 * when no edition has one. Bad ids (Open Library uses -1) are dropped.
 */
export function officialCovers(list: Edition[], workCovers: unknown): OfficialCover[] {
  const seen = new Set<string>();
  const out: OfficialCover[] = [];
  const add = (cover: string, name: string) => {
    if (!cover || seen.has(cover)) return;
    seen.add(cover);
    out.push({ cover, label: name });
  };
  const ol = (id: unknown) => (typeof id === 'number' && Number.isInteger(id) && id > 0 ? `ol:${id}` : '');
  for (const e of list) add(ol(e.coverId), label(e));
  for (const e of list) if (!ol(e.coverId) && e.cover) add(e.cover, label(e));
  if (!out.length && Array.isArray(workCovers)) for (const id of workCovers) add(ol(id), '');
  return out;
}

const plain = (s: string) => bookKey(String(s).split(/[:(]/)[0], '');
const surname = (author: string) => bookKey(String(author).split(',')[0].trim().split(/\s+/).pop() || '', '');
const quote = (s: string) => `"${String(s).replace(/["\\]/g, ' ').trim()}"`;
const sameBook = (a: { title: string; author: string }, b: { title: string; author: string }) =>
  plain(a.title) === plain(b.title) && (!a.author || !b.author || surname(a.author.split(',')[0]) === surname(b.author.split(',')[0]));

const BUNDLE = /\b(summary|study guide|analysis|sparknotes|cliffs ?notes|workbook|box(ed)? set|collection|omnibus|trilogy|books? \d+\s*[-–]\s*\d+|graphic novel|colou?ring book|companion)\b|#\s?\d/i;
/** Every surname a store credits ("Alan Moore & Dave Gibbons", "A, B and C"). */
const surnames = (author: string) => author.split(/,|&|\band\b/i).map((a) => surname(a)).filter(Boolean);
/** A store listing of this very book by its author: not a guide to it, a summary, a single issue or a box set it is part of. */
export const isTheBook = (book: { title: string; author: string }, x: { title: string; author: string }) =>
  !!x.author &&
  plain(book.title) === plain(x.title) &&
  (!book.author || surnames(x.author).includes(surname(book.author.split(',')[0]))) &&
  (!BUNDLE.test(x.title) || BUNDLE.test(book.title));
/** Store listings in their order, but the one titled exactly as the book first ("Watchmen" before "Watchmen: The Annotated Edition"). */
const exactFirst = <T extends { title: string }>(book: { title: string }, list: T[]) => {
  const exact = (x: T) => bookKey(x.title, '') === bookKey(book.title, '');
  return [...list.filter(exact), ...list.filter((x) => !exact(x))];
};

/** Google's search for a book by title and author. Editions and covers ask the same question, so it is cached once. */
const titleSearch = (b: { title: string; author: string }) =>
  `${volumesUrl(`intitle:${quote(b.title.split(':')[0])}${b.author ? ` inauthor:${quote(b.author.split(',')[0])}` : ''}`, 40)}&langRestrict=en`;

/** A card for a printing only Google Books knows. */
export function googleCard(v: Volume): Card {
  const { title, series } = splitSeries(v.title);
  return {
    work: `${GB}${v.id}`,
    title,
    author: v.authors.slice(0, 2).join(', '),
    author_keys: [],
    year: Number(v.year) || 0,
    pages: v.pages,
    rating: 0,
    ratings_count: 0,
    readers: 0,
    editions: 1,
    coverId: null,
    cover: v.hasCover && v.isbn ? `gb:${v.isbn}` : '',
    edition: `${GB}${v.id}`,
    isbn: v.isbn,
    languages: v.english ? ['eng'] : [],
    foreign: !v.english,
    subjects: subjectsOf(v.categories),
    series: series ?? null,
    series_key: '',
    publisher: v.publisher,
    description: tidy(v.description),
    ratings: rankRatings([googleRating(v)]),
  };
}

export const googleEdition = (v: Volume): Edition => ({
  key: `${GB}${v.id}`,
  title: v.title,
  publisher: v.publisher,
  year: v.year,
  pages: v.pages,
  isbn: v.isbn,
  coverId: null,
  format: '',
  audio: false,
  languages: v.english ? ['eng'] : [],
  ...(v.hasCover && v.isbn ? { cover: `gb:${v.isbn}` } : {}),
});

const googleRating = (v: Volume | null): SourceRating | null => (v && v.rating ? { source: 'Google Books', average: v.rating, count: v.ratings_count, url: v.link } : null);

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
      // The key is added here, so cached answers are filed under the URL without it.
      const key = url.startsWith(GOOGLE_API) && googleKey();
      try {
        const res = await fetcher(key ? `${url}&key=${encodeURIComponent(key)}` : url, { headers: { 'User-Agent': AGENT, Accept: 'application/json' }, signal: stop.signal });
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

  // Google is a complement: when it fails (no connection, or the keyless daily quota is used up) the app
  // carries on with Open Library and leaves Google alone for ten minutes.
  let googleQuietUntil = 0;
  async function google(url: string, maxAge = 168 * HOUR): Promise<any> {
    if (now() < googleQuietUntil && !cache.get(url)) return null;
    try {
      return await json(url, maxAge);
    } catch {
      googleQuietUntil = now() + 10 * 60e3;
      return null;
    }
  }

  // Apple is asked only for covers, one book at a time, and is left alone for ten minutes when it fails.
  let appleQuietUntil = 0;
  async function apple(url: string): Promise<any> {
    if (now() < appleQuietUntil && !cache.get(url)) return null;
    try {
      return await json(url, 720 * HOUR);
    } catch {
      appleQuietUntil = now() + 10 * 60e3;
      return null;
    }
  }

  // The publishers' own artwork for one book from each store, best first. Never a photo of a used copy, a summary's
  // cover, a single issue or a box set.
  const appleCovers = (book: { title: string; author: string }, data: unknown): OfficialCover[] =>
    exactFirst(book, toAppleBooks(data).filter((x) => isTheBook(book, x)))
      .slice(0, 3)
      .map((x) => ({ cover: x.cover, label: 'Apple Books' }));
  const googleCovers = (book: { title: string; author: string }, data: unknown): OfficialCover[] =>
    exactFirst(
      book,
      toVolumes(data).filter((v) => v.hasCover && v.english && isTheBook(book, { title: v.title, author: v.authors.join(', ') })),
    )
      .slice(0, 3)
      .map((v) => ({ cover: `gv:${v.id}`, label: 'Google Books', isbn: v.isbn }));

  /** Every store cover of a book, for the Change cover grid: Apple's, then Google's. Empty when neither can be asked. */
  async function publisherCovers(book: { title: string; author: string }): Promise<OfficialCover[]> {
    if (!book.title) return [];
    const [ap, gb] = await Promise.all([apple(appleSearchUrl(book.title, book.author)), google(titleSearch(book))]);
    return [...appleCovers(book, ap), ...googleCovers(book, gb)];
  }

  /**
   * A book's default cover: Apple's artwork, else Google's, else '' (the book's Open Library picture stands in).
   * Google is only asked when Apple has none, to spare the shared Google quota. null when a store that had to be
   * asked couldn't be, so a store that is briefly down never decides a cover for good.
   */
  async function bestCover(book: { title: string; author: string }): Promise<string | null> {
    if (!book.title) return '';
    const ap = await apple(appleSearchUrl(book.title, book.author));
    if (ap === null) return null;
    const fromApple = appleCovers(book, ap)[0];
    if (fromApple) return fromApple.cover;
    const gb = await google(titleSearch(book));
    if (gb === null) return null;
    return googleCovers(book, gb)[0]?.cover || '';
  }

  /** Whether Apple's answer for this book is already on the phone, so asking again costs nothing against its limit. */
  const appleKnown = (book: { title: string; author: string }) => !!cache.get(appleSearchUrl(book.title, book.author));

  /** The printing Google lists under this ISBN, if any. */
  async function volumeByIsbn(isbn: string): Promise<Volume | null> {
    const list = toVolumes(await google(volumesUrl(`isbn:${isbn}`, 3)));
    return list.find((v) => v.isbn === isbn) || list[0] || null;
  }

  /**
   * Whether Google has a real cover for this ISBN. A missing cover comes back as one of Google's small stand-ins
   * (a PNG, or a grey JPEG), so the image's size decides, not its type. null when it can't be told (offline, or the
   * browser preview, where Google doesn't allow the check).
   */
  async function googleHasCover(isbn: string): Promise<boolean | null> {
    const url = `gb-cover2:${isbn}`;
    const old = cache.get(url);
    if (old && now() - old.at < 720 * HOUR) return old.body === '1';
    try {
      const size = await slot(async () => {
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), 10000);
        try {
          const res = await fetcher(googleCoverUrl(isbn), { headers: { 'User-Agent': AGENT }, signal: stop.signal });
          return res.ok ? imageSize(new Uint8Array(await res.arrayBuffer())) : { width: 0, height: 0 };
        } finally {
          clearTimeout(timer);
        }
      });
      if (!size) return null;
      const has = size.width > 0 && !isGooglePlaceholder(size.width, size.height);
      cache.set(url, has ? '1' : '0', now());
      return has;
    } catch {
      return null;
    }
  }

  /** Google's cover of one printing, for when Open Library has no image of it. '' when Google says it has none. */
  async function exactCover(isbn: string, vol: Volume | null): Promise<string> {
    if (!isbn) return '';
    const has = vol?.hasCover || (await googleHasCover(isbn));
    // Unknown (browser preview, offline) counts as a yes: the cover view hides Google's stand-in if that is what loads.
    return has !== false ? `gb:${isbn}` : '';
  }

  /** Google's publisher image of a printing Open Library already has a picture of: only when Google surely has one. */
  async function publisherCover(isbn: string): Promise<string> {
    return isbn && (await googleHasCover(isbn)) === true ? `gb:${isbn}` : '';
  }

  /** The Open Library work a Google printing belongs to, matched strictly on title and author. */
  async function workFor(v: Volume): Promise<Card | null> {
    const title = v.title.split(':')[0];
    const found = await query({ q: `title:${quote(title)}${v.authors[0] ? ` author:${quote(v.authors[0])}` : ''}`, limit: '10' }).catch(() => [] as Card[]);
    const author = v.authors.join(', ');
    return found.find((c) => sameBook(c, { title: v.title, author })) || null;
  }

  async function query(params: Record<string, string>, maxAge = 24 * HOUR): Promise<Card[]> {
    const q = Object.entries({ lang: 'en', fields: FIELDS, limit: '24', ...params })
      .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
      .join('&');
    const data = await json(`${OL}/search.json?${q}`, maxAge);
    return (data?.docs || []).map(toCard).filter(Boolean) as Card[];
  }

  async function detail(work: string): Promise<Card | null> {
    if (isGoogleRef(work)) {
      const v = toVolume(await google(`${GOOGLE_API}/volumes/${encodeURIComponent(work.slice(GB.length))}?projection=full`));
      return v && googleCard(v);
    }
    const [info, ratings, found] = await Promise.all([
      json(`${OL}/works/${work}.json`, 720 * HOUR),
      json(`${OL}/works/${work}/ratings.json`, 168 * HOUR).catch(() => null),
      query({ q: `key:/works/${work}`, limit: '1' }, 168 * HOUR),
    ]);
    if (!info && !found.length) return null;
    const c: Card = found[0] || { ...toCard({ key: `/works/${work}`, title: info.title })! };
    // Google's ratings and description are per printing: ask about the edition this card shows.
    const vol = c.isbn ? await volumeByIsbn(c.isbn) : null;
    const rating = ratings?.summary?.average || c.rating || 0;
    const count = ratings?.summary?.count || c.ratings_count || 0;
    // Open Library sometimes files a translation's blurb under the work: only English is shown.
    const description = tidy(englishPart(typeof info?.description === 'string' ? info.description : info?.description?.value)) || tidy(englishPart(vol?.description || ''));
    return {
      ...c,
      description,
      subjects: subjectsOf(info?.subjects?.length ? info.subjects : c.subjects),
      rating,
      ratings_count: count,
      coverId: c.coverId || info?.covers?.find((n: number) => n > 0) || null,
      ratings: rankRatings([rating ? { source: 'Open Library', average: rating, count, url: `${OL}/works/${work}` } : null, googleRating(vol)]),
      stars: starCounts(ratings),
    };
  }

  /**
   * A work's English print editions. Open Library's list, with Google's cover on the printings Open Library has no
   * image of, Google's page count where Open Library has none, and the printings only Google lists.
   */
  async function editions(work: string, forCovers = false): Promise<Edition[]> {
    if (isGoogleRef(work)) {
      const v = toVolume(await google(`${GOOGLE_API}/volumes/${encodeURIComponent(work.slice(GB.length))}?projection=full`));
      return v ? [googleEdition(v)] : [];
    }
    const [data, about] = await Promise.all([
      json(`${OL}/works/${work}/editions.json?limit=100`, 168 * HOUR),
      query({ q: `key:/works/${work}`, limit: '1' }, 168 * HOUR).catch(() => [] as Card[]),
    ]);
    const known = ((data?.entries || []).map(toEdition).filter(Boolean) as Edition[]).filter((e) => !e.audio);
    const c = about[0];
    const vols = c ? toVolumes(await google(titleSearch(c))) : [];
    const byIsbn = new Map(vols.filter((v) => v.isbn).map((v) => [v.isbn, v]));
    const filled = known.flatMap((e) => {
      const v = e.isbn ? byIsbn.get(e.isbn) : undefined;
      // A printing with no cover, no page count and nothing from Google says too little to offer as an edition.
      // The cover picker still asks Google about its ISBN.
      if (!e.coverId && !e.pages && !v?.hasCover && !v?.pages && !(forCovers && e.isbn && !vols.length)) return [];
      return [
        {
          ...e,
          pages: e.pages || v?.pages || 0,
          // Without a Google list (no key, quota used up) every ISBN is a candidate: the pickers drop Google's stand-in.
          ...(!e.coverId && e.isbn && (v ? v.hasCover : !vols.length) ? { cover: `gb:${e.isbn}` } : {}),
        },
      ];
    });
    const isbns = new Set(known.map((e) => e.isbn).filter(Boolean));
    const extra = c
      ? vols.filter((v) => v.isbn && v.english && !isbns.has(v.isbn) && (v.hasCover || v.pages) && sameBook({ title: v.title, author: v.authors.join(', ') }, c)).map(googleEdition)
      : [];
    const all = [...filled, ...extra];
    // Untagged editions are often translations: one is kept only when its title is the English title.
    const englishTitle = c ? plain(c.title) : '';
    const inEnglish = all.filter((e) => e.languages.includes('eng') || (!e.languages.length && (!englishTitle || plain(e.title || c!.title).startsWith(englishTitle))));
    return inEnglish
      .sort((a, b) => score(b) - score(a) || String(b.year).localeCompare(String(a.year)))
      .slice(0, 40);
  }

  /**
   * The exact printing behind an ISBN (a scan or a typed number), as a card. Open Library and Google are asked
   * together. The card keeps Open Library's work (for editions, series, subjects) whenever one matches, but its
   * cover, page count and publisher are that printing's own, and `exact` carries the printing so adding the card
   * adds it.
   */
  async function byIsbn(isbn: string): Promise<Card | null> {
    let failed: unknown = null;
    const [found, raw, vol] = await Promise.all([
      query({ q: `isbn:${isbn}`, limit: '1' }).catch((e) => {
        failed = e;
        return [] as Card[];
      }),
      json(`${OL}/isbn/${isbn}.json`, 720 * HOUR).catch(() => null),
      volumeByIsbn(isbn),
    ]);
    const ed = toEdition(raw);
    // The search index lags new printings; the edition record still names its work.
    const olWork = /OL\d+W/.exec(raw?.works?.[0]?.key || '')?.[0];
    let c: Card | null = found[0] || (olWork ? await detail(olWork).catch(() => null) : null);
    if (!c && vol) c = (await workFor(vol)) || googleCard(vol);
    if (!c) {
      if (failed) throw failed;
      return null;
    }
    // The publisher's image of this printing when Google has one; Open Library's (often a photo of a used copy) when not.
    const cover = ed?.coverId ? await publisherCover(isbn) : await exactCover(isbn, vol);
    const ratings = rankRatings([c.rating ? { source: 'Open Library', average: c.rating, count: c.ratings_count, url: `${OL}/works/${c.work}` } : null, googleRating(vol), ...(c.ratings ?? [])]);
    const exact: Edition | undefined = ed
      ? { ...ed, isbn, pages: ed.pages || vol?.pages || 0, ...(cover ? { cover } : {}) }
      : vol
        ? { ...googleEdition(vol), isbn }
        : undefined;
    return {
      ...c,
      isbn,
      edition: exact?.key || c.edition,
      pages: exact?.pages || c.pages,
      // The printing's own picture, else the work's: shown only when Google turns out to have no cover of this printing.
      coverId: ed?.coverId || c.coverId,
      cover: cover || (c.coverId ? '' : c.cover || ''),
      publisher: exact?.publisher || '',
      description: c.description || tidy(englishPart(vol?.description || '')),
      ratings,
      ...(exact ? { exact } : {}),
    };
  }

  /** One printed edition by its ISBN, and the work it belongs to. Open Library first; Google for printings it lacks. */
  async function editionByIsbn(isbn: string): Promise<{ work: string; edition: Edition } | null> {
    let raw: any = null;
    let failed: unknown = null;
    try {
      raw = await json(`${OL}/isbn/${isbn}.json`, 720 * HOUR);
    } catch (e) {
      failed = e;
    }
    const edition = toEdition(raw);
    if (edition) {
      const vol = edition.coverId && edition.pages ? null : await volumeByIsbn(isbn);
      const cover = edition.coverId ? '' : await exactCover(isbn, vol);
      return {
        work: /OL\d+W/.exec(raw.works?.[0]?.key || '')?.[0] || '',
        edition: { ...edition, isbn: edition.isbn || isbn, pages: edition.pages || vol?.pages || 0, ...(cover ? { cover } : {}) },
      };
    }
    const vol = await volumeByIsbn(isbn);
    if (!vol) {
      if (failed) throw failed;
      return null;
    }
    const work = await workFor(vol);
    return { work: work?.work || '', edition: googleEdition(vol) };
  }

  /**
   * Every official published cover of a work: the publishers' artwork from Apple Books and Google first, then each
   * English edition's. One per image, never an upload.
   */
  async function covers(work: string, book?: { title: string; author: string }): Promise<OfficialCover[]> {
    const [list, info, top] = await Promise.all([
      editions(work, true),
      isGoogleRef(work) ? null : json(`${OL}/works/${work}.json`, 720 * HOUR).catch(() => null),
      book ? publisherCovers(book) : [],
    ]);
    const all = officialCovers(list, info?.covers);
    // Check Google's candidates where that is possible, so the grid doesn't fill with stand-ins.
    const checks = await Promise.all(all.map((o) => (o.cover.startsWith('gb:') ? googleHasCover(o.cover.slice(3)) : true)));
    const own = all.filter((_, i) => checks[i] !== false);
    // A printing's Google cover is the same picture as its Google volume's, which is what a default cover stores.
    const same = new Set(top.flatMap((o) => (o.isbn ? [`gb:${o.isbn}`] : [])));
    return [...top, ...own.filter((o) => !same.has(o.cover))];
  }

  /** What people are reading on Open Library this week: its public trending list. Refreshed every few hours. */
  async function trending(limit = 30): Promise<Card[]> {
    const data = await json(`${OL}/trending/weekly.json?limit=${limit}`, 6 * HOUR);
    const list = (data?.works || []).map(toCard).filter(Boolean) as Card[];
    if (!list.length) return list;
    // The trending list names no ISBNs. One search for the same works brings each one's English printing and its
    // ISBN, so the shelf can show the publisher's cover.
    const q = `key:(${list.map((c) => `"/works/${c.work}"`).join(' OR ')})`;
    const found = await query({ q, limit: String(list.length) }, 6 * HOUR).catch(() => [] as Card[]);
    const byWork = new Map(found.map((c) => [c.work, c]));
    return list.map((c) => {
      const f = byWork.get(c.work);
      return f ? { ...c, isbn: f.isbn, edition: f.edition || c.edition, coverId: f.coverId || c.coverId } : c;
    });
  }

  /**
   * Every book Open Library files under a series, in series order. The series is found by name, then
   * every work with that series key is asked for, which leaves out the companions and box sets a plain
   * search brings. Only books with a plain number stay; box sets ("1-7") are dropped.
   */
  async function series(name: string): Promise<Card[]> {
    const same = (c: Card) => c.series?.name.trim().toLowerCase() === name.trim().toLowerCase();
    const first = await query({ q: `series:${quote(name)}`, limit: '20' }, 168 * HOUR);
    const key = first.find((c) => same(c) && c.series_key)?.series_key;
    const all = key ? await query({ q: `series_key:${key}`, limit: '50' }, 168 * HOUR) : first;
    const seen = new Set<string>();
    return all
      .filter((c) => same(c) && typeof c.series?.position === 'number' && !seen.has(c.work) && seen.add(c.work))
      .sort((a, b) => a.series!.position! - b.series!.position!);
  }

  /**
   * The Open Library key of an author known only by name, as Google's books are. The name has to match in full; of
   * two authors who share it, the more widely read one is meant. '' when Open Library has nobody by that name.
   */
  async function authorKey(name: string): Promise<string> {
    const wanted = bookKey(name, '');
    if (wanted === '|') return '';
    const found = await query({ q: `author:${quote(name)}`, sort: 'readinglog', limit: '10' }, 168 * HOUR);
    for (const c of found) {
      const at = c.author.split(', ').findIndex((a) => bookKey(a, '') === wanted);
      if (at >= 0 && c.author_keys[at]) return c.author_keys[at];
    }
    return '';
  }

  return { query, authorKey, detail, editions, byIsbn, editionByIsbn, covers, bestCover, appleKnown, trending, volumeByIsbn, series };
}

export type Catalog = ReturnType<typeof createCatalog>;

const score = (e: Edition) => (isGoogleRef(e.key) ? -1 : 0) + (e.coverId ? 4 : e.cover ? 3 : 0) + (e.pages ? 3 : 0) + (e.languages.includes('eng') ? 2 : 0) + (e.isbn ? 1 : 0);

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
