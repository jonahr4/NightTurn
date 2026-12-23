// Google Books alongside Open Library: exact printings, real covers, and labelled ratings.
import { afterEach, describe, expect, test } from '@jest/globals';
import { coverRef, createCatalog, officialCovers, type CatalogCache, type Edition } from '../lib/catalog';
import { cleanCover, cleanMeta } from '../lib/clean';
import { goodreadsUrl, googleCoverUrl, isGooglePlaceholder, rankRatings, starCounts, toVolume } from '../lib/google';

const memory = (): CatalogCache & { keys: () => string[] } => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }), keys: () => [...m.keys()] };
};

type Answer = unknown | { status: number } | { image: string };

/** The first bytes of a PNG of this size. */
const pngBytes = (w: number, h: number) => {
  const b = new Uint8Array(24);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  b.set([w >>> 24, (w >> 16) & 255, (w >> 8) & 255, w & 255, h >>> 24, (h >> 16) & 255, (h >> 8) & 255, h & 255], 16);
  return b;
};
/** The first bytes of a JPEG of this size: an APP0 segment, then the frame header. */
const jpegBytes = (w: number, h: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0]);
/** What Google's cover endpoint sends: a real cover, its PNG stand-in, or its grey JPEG stand-in. */
const IMAGES: Record<string, Uint8Array> = { 'image/jpeg': jpegBytes(300, 466), 'image/png': pngBytes(128, 170), 'image/grey': jpegBytes(128, 184) };

/** A fetch that answers by URL. `{ image: kind }` answers a cover request with that kind of image. */
function server(routes: [RegExp, Answer][]) {
  const seen: string[] = [];
  const fetcher = (async (url: string) => {
    seen.push(url);
    const hit = routes.find(([re]) => re.test(url));
    if (!hit) return new Response('', { status: 404 });
    const body = hit[1] as any;
    if (body && typeof body === 'object' && 'status' in body) return new Response('', { status: body.status });
    if (body && typeof body === 'object' && 'image' in body) return new Response(IMAGES[body.image] as any, { headers: { 'content-type': body.image === 'image/png' ? 'image/png' : 'image/jpeg' } });
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  return { fetcher, seen };
}

const item = (id: string, isbn: string, over: object = {}) => ({
  id,
  volumeInfo: {
    title: 'Red Rising',
    authors: ['Pierce Brown'],
    publisher: 'Del Rey',
    publishedDate: '2015-07-07',
    pageCount: 416,
    industryIdentifiers: [{ type: 'ISBN_13', identifier: isbn }],
    averageRating: 4.5,
    ratingsCount: 1200,
    imageLinks: { thumbnail: 'http://books.google.com/x' },
    language: 'en',
    infoLink: 'http://books.google.com/books?id=' + id,
    ...over,
  },
});
const olDoc = { key: '/works/OL1W', title: 'Red Rising', author_name: ['Pierce Brown'], cover_i: 7, ratings_average: 4.1, ratings_count: 300, language: ['eng'], editions: { docs: [{ key: '/books/OL5M', language: ['eng'], isbn: ['9780345539786'] }] } };

describe('reading a Google volume', () => {
  test('takes the printing: title with subtitle, ISBN-13, pages, year, rating, cover and an https link', () => {
    expect(toVolume(item('abc', '9780345539786', { subtitle: 'Book 1' }))).toEqual({
      id: 'abc', title: 'Red Rising: Book 1', authors: ['Pierce Brown'], publisher: 'Del Rey', year: '2015', pages: 416, isbn: '9780345539786',
      description: '', rating: 4.5, ratings_count: 1200, hasCover: true, english: true, link: 'https://books.google.com/books?id=abc', categories: [],
    });
  });
  test('an ISBN-10 only volume gets its ISBN-13; no image means no cover; nonsense numbers are zero', () => {
    const v = toVolume(item('x', '', { industryIdentifiers: [{ type: 'ISBN_10', identifier: '0345539788' }], imageLinks: undefined, pageCount: -3, averageRating: 9 }))!;
    expect(v).toMatchObject({ isbn: '9780345539786', hasCover: false, pages: 0, rating: 0 });
  });
  test('no id or no title is not a volume', () => {
    expect(toVolume({ volumeInfo: { title: 'X' } })).toBeNull();
    expect(toVolume({ id: 'x', volumeInfo: {} })).toBeNull();
  });
});

describe('ratings and links', () => {
  test('one rating per source, the most-rated first; empty ones dropped', () => {
    const r = rankRatings([
      { source: 'Open Library', average: 4.1, count: 2, url: 'a' },
      { source: 'Google Books', average: 4.4, count: 900, url: 'b' },
      { source: 'Google Books', average: 4, count: 10, url: 'c' },
      { source: 'Open Library', average: 0, count: 0, url: 'd' },
      null,
    ]);
    expect(r.map((x) => [x.source, x.count])).toEqual([['Google Books', 900], ['Open Library', 2]]);
  });
  test("Open Library's star counts come back 1 star first, or null when there are none", () => {
    expect(starCounts({ counts: { 1: 2, 2: 0, 3: 5, 4: 20, 5: 40 } })).toEqual([2, 0, 5, 20, 40]);
    expect(starCounts({ counts: { 1: 0 } })).toBeNull();
    expect(starCounts(null)).toBeNull();
  });
  test('Goodreads opens the edition by ISBN, or searches title and first author', () => {
    expect(goodreadsUrl({ isbn: '9780345539786', title: 'Red Rising' })).toBe('https://www.goodreads.com/search?q=9780345539786');
    expect(goodreadsUrl({ title: 'Red Rising: Book 1', author: 'Pierce Brown, Someone' })).toBe('https://www.goodreads.com/search?q=Red%20Rising%20Pierce%20Brown');
  });
  test("Google's stand-in is told apart by its size", () => {
    expect(isGooglePlaceholder(128, 170)).toBe(true);
    expect(isGooglePlaceholder(300, 459)).toBe(false);
    expect(googleCoverUrl('9780345539786')).toContain('vid=ISBN9780345539786');
  });
});

describe('a scanned ISBN finds that exact printing', () => {
  test("Open Library knows the printing but has no image of it: Google's cover of that ISBN is used, not another printing's", async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [olDoc] }],
      [/\/isbn\/9780345539793\.json/, { key: '/books/OL9M', number_of_pages: 382, publishers: ['Del Rey'] }],
      [/googleapis.*isbn%3A9780345539793/, { items: [item('g1', '9780345539793')] }],
    ]);
    const c = (await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539793'))!;
    expect(c).toMatchObject({ work: 'OL1W', edition: 'OL9M', isbn: '9780345539793', pages: 382, publisher: 'Del Rey', coverId: 7, cover: 'gb:9780345539793' });
    expect(coverRef(c)).toBe('gb:9780345539793');
    expect(c.ratings!.map((r) => r.source)).toEqual(['Google Books', 'Open Library']);
  });

  test('without the Volumes API, a cover check on the image decides; a PNG means Google has none, so the work cover stays', async () => {
    const routes: [RegExp, Answer][] = [
      [/search\.json/, { docs: [olDoc] }],
      [/\/isbn\/9780345539793\.json/, { key: '/books/OL9M', number_of_pages: 382 }],
      [/googleapis/, { status: 429 }],
    ];
    const jpeg = server([...routes, [/books\.google\.com\/books\/content/, { image: 'image/jpeg' }]]);
    expect(await createCatalog({ cache: memory(), fetcher: jpeg.fetcher }).byIsbn('9780345539793')).toMatchObject({ cover: 'gb:9780345539793', coverId: 7 });
    const png = server([...routes, [/books\.google\.com\/books\/content/, { image: 'image/png' }]]);
    expect(await createCatalog({ cache: memory(), fetcher: png.fetcher }).byIsbn('9780345539793')).toMatchObject({ cover: '', coverId: 7 });
  });

  test("a printing Open Library doesn't list is found through Google and tied to Open Library's work when title and author match", async () => {
    const { fetcher } = server([
      [/search\.json.*q=isbn/, { docs: [] }],
      [/search\.json.*q=title/, { docs: [olDoc] }],
      [/googleapis.*isbn%3A9781473646728/, { items: [item('uk', '9781473646728', { publisher: 'Hodder', pageCount: 400 })] }],
      [/books\.google\.com\/books\/content/, { image: 'image/jpeg' }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).byIsbn('9781473646728')).toMatchObject({ work: 'OL1W', edition: 'gb_uk', pages: 400, publisher: 'Hodder', cover: 'gb:9781473646728' });
  });

  test('a printing only Google knows becomes a Google card', async () => {
    const { fetcher } = server([[/googleapis.*isbn%3A9781473646728/, { items: [item('only', '9781473646728', { title: 'A Small Press Book', authors: ['N. Body'] })] }]]);
    expect(await createCatalog({ cache: memory(), fetcher }).byIsbn('9781473646728')).toMatchObject({ work: 'gb_only', title: 'A Small Press Book', author: 'N. Body', cover: 'gb:9781473646728', pages: 416 });
  });

  test('Google failing (quota used up) leaves Open Library answering, and Google is left alone for a while', async () => {
    const { fetcher, seen } = server([
      [/search\.json/, { docs: [olDoc] }],
      [/\/isbn\//, { key: '/books/OL9M', covers: [55] }],
      [/googleapis/, { status: 429 }],
    ]);
    let t = 0;
    const cat = createCatalog({ cache: memory(), fetcher, now: () => t });
    expect(await cat.byIsbn('9780345539793')).toMatchObject({ work: 'OL1W', coverId: 55, cover: '' });
    t = 60e3;
    await cat.byIsbn('9780345539786');
    expect(seen.filter((u) => u.includes('googleapis'))).toHaveLength(1);
  });
});

describe('the Google key', () => {
  afterEach(() => {
    delete process.env.EXPO_PUBLIC_GOOGLE_BOOKS_KEY;
  });
  test('is sent with Volumes requests but never stored in the cache', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_BOOKS_KEY = 'k-123';
    const cache = memory();
    const { fetcher, seen } = server([[/googleapis/, { items: [] }]]);
    await createCatalog({ cache, fetcher }).volumeByIsbn('9780345539786');
    expect(seen[0]).toMatch(/&key=k-123$/);
    expect(cache.keys().join(' ')).not.toContain('k-123');
  });
});

describe('editions and covers', () => {
  const routes = (extra: [RegExp, Answer][] = []): [RegExp, Answer][] => [
    [/editions\.json/, { entries: [
      { key: '/books/OL1M', covers: [101], isbn_13: ['9780000000101'], languages: [{ key: '/languages/eng' }] },
      { key: '/books/OL2M', isbn_13: ['9780345539793'], languages: [{ key: '/languages/eng' }] },
      { key: '/books/OL3M', isbn_13: ['9780345539786'], number_of_pages: 300, languages: [{ key: '/languages/eng' }] },
    ] }],
    [/search\.json/, { docs: [olDoc] }],
    [/works\/OL1W\.json/, { covers: [101] }],
    ...extra,
  ];

  test("Google fills a printing's missing cover and pages, and adds the English printings only it lists", async () => {
    const { fetcher } = server(routes([[/googleapis.*intitle/, { items: [
      item('a', '9780345539793', { pageCount: 382 }),
      item('b', '9781473646728', { publisher: 'Hodder' }),
      item('c', '9782000000000', { title: 'Something Else' }),
    ] }]]));
    const list = await createCatalog({ cache: memory(), fetcher }).editions('OL1W');
    // OL3M's ISBN isn't in Google's list, so it gets no Google cover. Printings only Google lists come after
    // equally complete Open Library ones.
    expect(list.map((e) => [e.key, coverRef(e), e.pages])).toEqual([
      ['OL2M', 'gb:9780345539793', 382],
      ['gb_b', 'gb:9781473646728', 416],
      ['OL1M', 'ol:101', 0],
      ['OL3M', '', 300],
    ]);
  });

  test('the cover picker shows every real cover once and drops ones Google says it lacks', async () => {
    const { fetcher } = server(routes([
      [/googleapis/, { status: 429 }],
      [/content\?vid=ISBN9780345539786/, { image: 'image/jpeg' }],
      [/content\?vid=ISBN9780345539793/, { image: 'image/png' }],
    ]));
    expect((await createCatalog({ cache: memory(), fetcher }).covers('OL1W')).map((o) => o.cover)).toEqual(['ol:101', 'gb:9780345539786']);
  });

  test("a printing Open Library has only an ISBN for still offers Google's cover in the picker, but not as an edition", async () => {
    const { fetcher } = server(routes([[/googleapis/, { status: 429 }], [/content\?vid=ISBN/, { image: 'image/jpeg' }]]));
    const cat = createCatalog({ cache: memory(), fetcher });
    expect((await cat.covers('OL1W')).map((o) => o.cover)).toEqual(['ol:101', 'gb:9780345539786', 'gb:9780345539793']);
    expect((await cat.editions('OL1W')).map((e) => e.key)).not.toContain('OL2M');
  });

  test("Open Library's images come before Google's, and Google's never repeat", () => {
    const ed = (key: string, coverId: number | null, cover?: string): Edition => ({ key, title: 'T', publisher: '', year: '', pages: 0, isbn: '', coverId, format: '', audio: false, languages: [], ...(cover ? { cover } : {}) });
    expect(officialCovers([ed('a', null, 'gb:9780345539793'), ed('b', 5), ed('c', null, 'gb:9780345539793')], [5]).map((o) => o.cover)).toEqual(['ol:5', 'gb:9780345539793']);
  });
});

describe('details', () => {
  test('ratings from both sources, named, with the star spread, and the description from Google when Open Library has none', async () => {
    const { fetcher } = server([
      [/works\/OL1W\/ratings\.json/, { summary: { average: 4.1, count: 300 }, counts: { 1: 5, 2: 10, 3: 40, 4: 100, 5: 145 } }],
      [/works\/OL1W\.json/, { title: 'Red Rising' }],
      [/search\.json/, { docs: [olDoc] }],
      [/googleapis.*isbn%3A9780345539786/, { items: [item('g', '9780345539786', { description: '<p>Darrow is a Red.</p>' })] }],
    ]);
    const c = (await createCatalog({ cache: memory(), fetcher }).detail('OL1W'))!;
    expect(c.ratings).toEqual([
      { source: 'Google Books', average: 4.5, count: 1200, url: 'https://books.google.com/books?id=g' },
      { source: 'Open Library', average: 4.1, count: 300, url: 'https://openlibrary.org/works/OL1W' },
    ]);
    expect(c.stars).toEqual([5, 10, 40, 100, 145]);
    expect(c.description).toBe('Darrow is a Red.');
  });
});

describe('editionByIsbn', () => {
  test('a printing only Google lists is still found, tied to the Open Library work', async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [olDoc] }],
      [/googleapis.*isbn%3A9781473646728/, { items: [item('uk', '9781473646728', { publisher: 'Hodder', pageCount: 400 })] }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).editionByIsbn('9781473646728')).toMatchObject({ work: 'OL1W', edition: { key: 'gb_uk', pages: 400, publisher: 'Hodder', cover: 'gb:9781473646728' } });
  });
});

describe('stored records', () => {
  test("Google's covers and keys are kept; anything else is still refused", () => {
    expect(cleanCover('gb:9780345539786')).toBe('gb:9780345539786');
    expect(cleanCover('gb:javascript:x')).toBe('');
    expect(cleanMeta({ work: 'gb_abc-DEF_1', edition: 'gb_abc-DEF_1', rating: 4.5, ratings_count: 10, rating_source: 'Google Books' })).toEqual({ work: 'gb_abc-DEF_1', edition: 'gb_abc-DEF_1', rating: 4.5, ratings_count: 10, rating_source: 'Google Books' });
    expect(cleanMeta({ work: 'gb_', rating_source: 'Goodreads' })).toBeUndefined();
  });
});
