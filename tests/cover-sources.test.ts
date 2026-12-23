// A book's default cover: the publisher's artwork from Apple Books, then Google, then Open Library.
import { describe, expect, test } from '@jest/globals';
import { appleCoverUrl, appleRef, toAppleBooks } from '../lib/apple';
import { createCatalog, isTheBook, type CatalogCache } from '../lib/catalog';
import { cleanCover } from '../lib/clean';
import { googleVolumeCoverUrl, isGoogleCover } from '../lib/google';

const memory = (): CatalogCache => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }) };
};

/** A fetch that answers JSON by URL; a number answers with that HTTP status. */
function server(routes: [RegExp, unknown][]) {
  const seen: string[] = [];
  const fetcher = (async (url: string) => {
    seen.push(url);
    const hit = routes.find(([re]) => re.test(url));
    if (!hit) return new Response('', { status: 404 });
    if (typeof hit[1] === 'number') return new Response('', { status: hit[1] });
    if (hit[1] instanceof Uint8Array) return new Response(hit[1] as any, { headers: { 'content-type': 'image/jpeg' } });
    return new Response(JSON.stringify(hit[1]));
  }) as unknown as typeof fetch;
  return { fetcher, seen };
}

const ART = 'https://is1-ssl.mzstatic.com/image/thumb/Publication211/v4/13/fb/63/13fb6355-fce2/9780593135211.d.jpg/100x100bb.jpg';
const PATH = 'Publication211/v4/13/fb/63/13fb6355-fce2/9780593135211.d.jpg';
const ebook = (trackName: string, artistName: string, art = ART) => ({ kind: 'ebook', trackName, artistName, artworkUrl100: art });
const volume = (id: string, title: string, author: string, isbn = '', over: object = {}) => ({
  id,
  volumeInfo: { title, authors: [author], language: 'en', imageLinks: { thumbnail: 'http://books.google.com/x' }, industryIdentifiers: isbn ? [{ type: 'ISBN_13', identifier: isbn }] : [], ...over },
});
const BOOK = { title: 'A Game of Thrones', author: 'George R. R. Martin' };
const APPLE = /itunes\.apple\.com\/search/;
const GOOGLE = /googleapis\.com\/books\/v1\/volumes\?q=intitle/;

describe("Apple's artwork", () => {
  test('keeps only the path of an Apple artwork URL, and builds the sizes from it', () => {
    expect(appleRef(ART)).toBe(`ap:${PATH}`);
    expect(appleCoverUrl(PATH)).toBe(`https://is1-ssl.mzstatic.com/image/thumb/${PATH}/600x900bb.jpg`);
    expect(appleCoverUrl(PATH, false)).toMatch(/300x450bb\.jpg$/);
  });

  test('refuses anything that is not Apple artwork', () => {
    expect(appleRef('https://evil.example/image/thumb/a/b.jpg/100x100bb.jpg')).toBe('');
    expect(appleRef('http://is1-ssl.mzstatic.com/image/thumb/a/b.jpg/100x100bb.jpg')).toBe('');
    expect(appleRef('https://is1-ssl.mzstatic.com/image/thumb/../x/b.jpg/100x100bb.jpg')).toBe('');
    expect(appleRef(undefined)).toBe('');
  });

  test('reads search results, skipping ones without usable artwork', () => {
    expect(toAppleBooks({ results: [ebook('A Game of Thrones', 'George R. R. Martin'), ebook('No art', 'X', 'https://x.example/a.jpg')] })).toEqual([
      { title: 'A Game of Thrones', author: 'George R. R. Martin', cover: `ap:${PATH}` },
    ]);
    expect(toAppleBooks(null)).toEqual([]);
  });
});

describe('telling the book from things about it', () => {
  test('the same title by the same author', () => {
    expect(isTheBook(BOOK, { title: 'A Game of Thrones (HBO Tie-in Edition)', author: 'George R.R. Martin' })).toBe(true);
    expect(isTheBook(BOOK, { title: 'A Game of Thrones', author: 'Summary Press' })).toBe(false);
    expect(isTheBook(BOOK, { title: 'A Game of Thrones', author: '' })).toBe(false);
  });

  test('not a summary, a guide or a box set', () => {
    expect(isTheBook(BOOK, { title: 'A Game of Thrones Box Set', author: 'George R. R. Martin' })).toBe(false);
    expect(isTheBook(BOOK, { title: 'A Game of Thrones: Summary and Analysis', author: 'George R. R. Martin' })).toBe(false);
    expect(isTheBook(BOOK, { title: 'A Game of Thrones Summary', author: 'George R. R. Martin' })).toBe(false);
    expect(isTheBook(BOOK, { title: 'A Game of Thrones: The Graphic Novel', author: 'George R. R. Martin' })).toBe(false);
    expect(isTheBook({ title: 'The Collection', author: 'A. Writer' }, { title: 'The Collection', author: 'A. Writer' })).toBe(true);
    expect(isTheBook({ title: 'Watchmen', author: 'Alan Moore' }, { title: 'Watchmen (1986-) #1', author: 'Alan Moore & Dave Gibbons' })).toBe(false);
  });

  test('any credited author counts, however the store joins the names', () => {
    const w = { title: 'Watchmen', author: 'Alan Moore' };
    expect(isTheBook(w, { title: 'Watchmen (2019 Edition)', author: 'Alan Moore & Dave Gibbons' })).toBe(true);
    expect(isTheBook(w, { title: 'Watchmen', author: 'Dave Gibbons and Alan Moore' })).toBe(true);
    expect(isTheBook(w, { title: 'Watchmen', author: 'Dave Gibbons' })).toBe(false);
  });

  test('the listing titled exactly as the book comes first', async () => {
    const { fetcher } = server([
      [APPLE, { results: [ebook('Watchmen: The Annotated Edition', 'Alan Moore, Leslie S. Klinger & Dave Gibbons', ART.replace('9780593135211', 'annotated')), ebook('Watchmen', 'Alan Moore & Dave Gibbons')] }],
      [GOOGLE, { items: [] }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).bestCover({ title: 'Watchmen', author: 'Alan Moore' })).toBe(`ap:${PATH}`);
  });
});

describe('the default cover', () => {
  test("Apple's artwork comes first", async () => {
    const { fetcher } = server([
      [APPLE, { results: [ebook('A Game of Thrones: Summary', 'Book Notes'), ebook('A Game of Thrones', 'George R. R. Martin')] }],
      [GOOGLE, { items: [volume('g1', 'A Game of Thrones', 'George R. R. Martin', '9780553593716')] }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).bestCover(BOOK)).toBe(`ap:${PATH}`);
  });

  test("Google's when Apple has no ebook of it, skipping box sets and other authors", async () => {
    const { fetcher } = server([
      [APPLE, { results: [ebook('A Clash of Kings', 'George R. R. Martin')] }],
      [GOOGLE, { items: [volume('box', 'A Game of Thrones 4-Book Box Set', 'George R. R. Martin'), volume('fake', 'A Game of Thrones', 'Someone Else'), volume('g1', 'A Game of Thrones', 'George R. R. Martin')] }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).bestCover(BOOK)).toBe('gv:g1');
  });

  test("undecided while Apple can't be asked: a store that is briefly down never settles a cover", async () => {
    const { fetcher, seen } = server([
      [APPLE, 503],
      [GOOGLE, { items: [volume('g1', 'A Game of Thrones', 'George R. R. Martin')] }],
    ]);
    const cat = createCatalog({ cache: memory(), fetcher });
    expect(await cat.bestCover(BOOK)).toBeNull();
    expect(await cat.bestCover({ title: 'Dune', author: 'Frank Herbert' })).toBeNull();
    // Apple is left alone for a while after failing, and Google is never asked in its place.
    expect(seen.filter((u) => APPLE.test(u))).toHaveLength(1);
    expect(seen.filter((u) => GOOGLE.test(u))).toHaveLength(0);
  });

  test('Google is asked only when Apple has nothing, and undecided if Google then fails', async () => {
    const { fetcher, seen } = server([[APPLE, { results: [ebook('A Game of Thrones', 'George R. R. Martin')] }]]);
    expect(await createCatalog({ cache: memory(), fetcher }).bestCover(BOOK)).toBe(`ap:${PATH}`);
    expect(seen.filter((u) => GOOGLE.test(u))).toHaveLength(0);
    const down = server([[APPLE, { results: [] }], [GOOGLE, 503]]).fetcher;
    expect(await createCatalog({ cache: memory(), fetcher: down }).bestCover(BOOK)).toBeNull();
  });

  test("nothing when neither store has it, so Open Library's cover stays", async () => {
    const { fetcher } = server([[APPLE, { results: [] }], [GOOGLE, { items: [] }]]);
    expect(await createCatalog({ cache: memory(), fetcher }).bestCover(BOOK)).toBe('');
  });

  test('Apple is never sent the Google key', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_BOOKS_KEY = 'k';
    try {
      const { fetcher, seen } = server([[APPLE, { results: [] }]]);
      await createCatalog({ cache: memory(), fetcher }).bestCover(BOOK);
      expect(seen.find((u) => APPLE.test(u))).not.toMatch(/key=/);
      expect(seen.find((u) => GOOGLE.test(u))).toMatch(/key=k/);
    } finally {
      delete process.env.EXPO_PUBLIC_GOOGLE_BOOKS_KEY;
    }
  });
});

describe('the Change cover picker', () => {
  test("lists Apple's and Google's artwork before the editions' covers, each picture once", async () => {
    const { fetcher } = server([
      [APPLE, { results: [ebook('A Game of Thrones', 'George R. R. Martin')] }],
      [GOOGLE, { items: [volume('g1', 'A Game of Thrones', 'George R. R. Martin', '9780553593716'), volume('g2', 'A Game of Thrones', 'George R. R. Martin', '9780553103540')] }],
      [/works\/OL1W\/editions\.json/, { entries: [{ key: '/books/OL1M', title: 'A Game of Thrones', covers: [11], languages: [{ key: '/languages/eng' }], isbn_13: ['9780553103540'] }] }],
      [/search\.json/, { docs: [{ key: '/works/OL1W', title: 'A Game of Thrones', author_name: ['George R. R. Martin'], language: ['eng'] }] }],
      [/works\/OL1W\.json/, { title: 'A Game of Thrones', covers: [11] }],
    ]);
    const list = await createCatalog({ cache: memory(), fetcher }).covers('OL1W', BOOK);
    expect(list.map((o) => [o.cover, o.label])).toEqual([
      [`ap:${PATH}`, 'Apple Books'],
      ['gv:g1', 'Google Books'],
      ['gv:g2', 'Google Books'],
      ['ol:11', 'A Game of Thrones'],
    ]);
  });

  test("a printing's Google cover is listed once, as the volume a default cover would store", async () => {
    const { fetcher } = server([
      [GOOGLE, { items: [volume('g1', 'A Game of Thrones', 'George R. R. Martin', '9780553593716')] }],
      [/works\/OL1W\/editions\.json/, { entries: [{ key: '/books/OL2M', title: 'A Game of Thrones', publishers: ['Bantam'], languages: [{ key: '/languages/eng' }], isbn_13: ['9780553593716'] }] }],
      // A real cover (a 300x466 JPEG's first bytes) for that printing.
      [/books\/content\?vid=ISBN9780553593716/, new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 1, 210, 1, 44, 3, 0, 0])],
      [/search\.json/, { docs: [{ key: '/works/OL1W', title: 'A Game of Thrones', author_name: ['George R. R. Martin'], language: ['eng'] }] }],
    ]);
    const list = await createCatalog({ cache: memory(), fetcher }).covers('OL1W', BOOK);
    expect(list.map((o) => o.cover)).toEqual(['gv:g1']);
  });
});

describe('storing the new covers', () => {
  test('Google volume and Apple artwork covers are kept; anything odd is not', () => {
    expect(cleanCover('gv:zyTCAlFPjgYC')).toBe('gv:zyTCAlFPjgYC');
    expect(cleanCover(`ap:${PATH}`)).toBe(`ap:${PATH}`);
    expect(cleanCover('gv:javascript:x')).toBe('');
    expect(cleanCover('ap:../../etc/passwd.jpg')).toBe('');
    expect(cleanCover('ap:a b.jpg')).toBe('');
  });

  test('both Google kinds are checked for its stand-in picture', () => {
    expect(isGoogleCover('gv:abc')).toBe(true);
    expect(isGoogleCover('gb:9780553593716')).toBe(true);
    expect(isGoogleCover(`ap:${PATH}`)).toBe(false);
    expect(googleVolumeCoverUrl('a b')).toContain('id=a%20b');
  });
});
