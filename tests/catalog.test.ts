// The Open Library client: queries, caching, offline behaviour and parsing.
import { describe, expect, test } from '@jest/globals';
import { coverUrl, createCatalog, subjectsOf, toCard, Unreachable, type CatalogCache } from '../lib/catalog';

const memory = (): CatalogCache & { size: () => number } => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }), size: () => m.size };
};
const doc = (n: number, over: object = {}) => ({ key: `/works/OL${n}W`, title: `Book ${n}`, author_name: ['Pierce Brown'], author_key: ['OL7621609A'], cover_i: n, language: ['eng'], ...over });
type Route = [RegExp, unknown | ((url: string) => unknown)];
/** A fetch that answers by URL; `status` instead of a body sends that HTTP status. */
function server(routes: Route[]) {
  const seen: string[] = [];
  const fetcher = (async (url: string) => {
    seen.push(url);
    const hit = routes.find(([re]) => re.test(url));
    if (!hit) return new Response('', { status: 404 });
    const body = typeof hit[1] === 'function' ? (hit[1] as (u: string) => unknown)(url) : hit[1];
    if (body && typeof body === 'object' && 'status' in body) return new Response('', { status: (body as { status: number }).status });
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  return { fetcher, seen };
}
const offline = (async () => {
  throw new TypeError('Network request failed');
}) as unknown as typeof fetch;

describe('query', () => {
  test('asks for English results with the needed fields, and returns cards', async () => {
    const { fetcher, seen } = server([[/search\.json/, { docs: [doc(1), doc(2)] }]]);
    const cards = await createCatalog({ cache: memory(), fetcher }).query({ q: 'red rising' });
    expect(cards.map((c) => c.work)).toEqual(['OL1W', 'OL2W']);
    expect(seen[0]).toMatch(/lang=en/);
    expect(seen[0]).toMatch(/q=red%20rising/);
  });

  test('a fresh cached answer is used without asking again', async () => {
    const { fetcher, seen } = server([[/search\.json/, { docs: [doc(1)] }]]);
    const catalog = createCatalog({ cache: memory(), fetcher, now: () => 1000 });
    await catalog.query({ q: 'x' });
    await catalog.query({ q: 'x' });
    expect(seen).toHaveLength(1);
  });

  test('an expired answer is asked for again', async () => {
    const { fetcher, seen } = server([[/search\.json/, { docs: [doc(1)] }]]);
    let clock = 0;
    const catalog = createCatalog({ cache: memory(), fetcher, now: () => clock });
    await catalog.query({ q: 'x' });
    clock = 25 * 36e5;
    await catalog.query({ q: 'x' });
    expect(seen).toHaveLength(2);
  });

  test('offline with nothing cached says Open Library is not answering', async () => {
    await expect(createCatalog({ cache: memory(), fetcher: offline }).query({ q: 'x' })).rejects.toBeInstanceOf(Unreachable);
  });

  test('a server error is treated like offline, and is not cached', async () => {
    const cache = memory();
    const { fetcher } = server([[/search\.json/, { status: 503 }]]);
    await expect(createCatalog({ cache, fetcher }).query({ q: 'x' })).rejects.toThrow(/isn't answering/);
    expect(cache.size()).toBe(0);
  });

  test('not found gives no cards rather than an error', async () => {
    const { fetcher } = server([]);
    expect(await createCatalog({ cache: memory(), fetcher }).query({ q: 'x' })).toEqual([]);
  });

  test('hits without a work id or title are dropped', async () => {
    const { fetcher } = server([[/search\.json/, { docs: [doc(1), { key: '/books/OL1M', title: 'Edition' }, { key: '/works/OL3W' }] }]]);
    expect((await createCatalog({ cache: memory(), fetcher }).query({ q: 'x' })).map((c) => c.work)).toEqual(['OL1W']);
  });

  test('never more than four requests at once', async () => {
    let inFlight = 0;
    let most = 0;
    const fetcher = (async () => {
      most = Math.max(most, ++inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return new Response(JSON.stringify({ docs: [] }));
    }) as unknown as typeof fetch;
    const catalog = createCatalog({ cache: memory(), fetcher });
    await Promise.all(Array.from({ length: 10 }, (_, i) => catalog.query({ q: `q${i}` })));
    expect(most).toBe(4);
  });
});

describe('detail', () => {
  const routes = (): Route[] => [
    [/works\/OL1W\.json/, { title: 'Red Rising', description: { value: 'Darrow is a Red.\n----------\nSource: somewhere' }, subjects: ['Science fiction', 'Fiction', 'Mars'], covers: [-1, 77] }],
    [/ratings\.json/, { summary: { average: 4.3, count: 900 } }],
    [/search\.json/, { docs: [doc(1, { title: 'Red Rising', cover_i: undefined })] }],
  ];

  test('combines the work, its ratings and its search entry', async () => {
    const { fetcher } = server(routes());
    const c = (await createCatalog({ cache: memory(), fetcher }).detail('OL1W'))!;
    expect(c).toMatchObject({ work: 'OL1W', title: 'Red Rising', rating: 4.3, ratings_count: 900, coverId: 77, description: 'Darrow is a Red.' });
    expect(c.subjects).toEqual(['Science fiction', 'Mars']);
  });

  test('missing ratings are not fatal', async () => {
    const { fetcher } = server(routes().filter(([re]) => !re.test('ratings.json')));
    expect((await createCatalog({ cache: memory(), fetcher }).detail('OL1W'))!.title).toBe('Red Rising');
  });

  test('an unknown work is null', async () => {
    const { fetcher } = server([[/search\.json/, { docs: [] }]]);
    expect(await createCatalog({ cache: memory(), fetcher }).detail('OL404W')).toBeNull();
  });

  test('a work missing from search still makes a card from its own record', async () => {
    const { fetcher } = server([routes()[0], [/search\.json/, { docs: [] }]]);
    expect((await createCatalog({ cache: memory(), fetcher }).detail('OL1W'))).toMatchObject({ work: 'OL1W', title: 'Red Rising' });
  });
});

describe('editions', () => {
  const ed = (n: number, over: object = {}) => ({ key: `/books/OL${n}M`, title: `Ed ${n}`, publishers: ['Del Rey'], publish_date: 'Jan 2014', number_of_pages: 382, isbn_13: [`97800000000${n}`], covers: [n], languages: [{ key: '/languages/eng' }], ...over });

  test('English print editions, best described first', async () => {
    const entries = [ed(1, { covers: undefined }), ed(2), ed(3), ed(4, { physical_format: 'Audio CD' })];
    const { fetcher } = server([[/editions\.json/, { entries }]]);
    const list = await createCatalog({ cache: memory(), fetcher }).editions('OL1W');
    expect(list.map((e) => e.key)).toEqual(['OL2M', 'OL3M', 'OL1M']);
    expect(list[0]).toMatchObject({ publisher: 'Del Rey', year: '2014', pages: 382, coverId: 2 });
  });

  test('editions with neither a cover nor a page count are dropped', async () => {
    const { fetcher } = server([[/editions\.json/, { entries: [ed(1, { covers: undefined, number_of_pages: 0 }), ed(2)] }]]);
    expect((await createCatalog({ cache: memory(), fetcher }).editions('OL1W')).map((e) => e.key)).toEqual(['OL2M']);
  });

  test('with few English editions, untagged ones are offered; tagged foreign ones never', async () => {
    const entries = [ed(1), ed(2, { languages: undefined }), ed(3, { languages: [{ key: '/languages/fre' }] })];
    const { fetcher } = server([[/editions\.json/, { entries }]]);
    expect((await createCatalog({ cache: memory(), fetcher }).editions('OL1W')).map((e) => e.key).sort()).toEqual(['OL1M', 'OL2M']);
  });

  test('no editions', async () => {
    const { fetcher } = server([]);
    expect(await createCatalog({ cache: memory(), fetcher }).editions('OL1W')).toEqual([]);
  });
});

describe('byIsbn', () => {
  test("finds the work and takes the edition's own details", async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [doc(1, { title: 'Red Rising' })] }],
      [/isbn\/9780345539786/, { key: '/books/OL9M', number_of_pages: 400, covers: [99], publishers: ['Del Rey'] }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539786')).toMatchObject({ work: 'OL1W', isbn: '9780345539786', edition: 'OL9M', pages: 400, coverId: 99, publisher: 'Del Rey' });
  });

  test('an ISBN nobody knows is null', async () => {
    const { fetcher } = server([[/search\.json/, { docs: [] }]]);
    expect(await createCatalog({ cache: memory(), fetcher }).byIsbn('9780000000000')).toBeNull();
  });

  test('the scanned edition rides along, with the ISBN that was scanned even when the record lists another first', async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [doc(1, { title: 'Red Rising', editions: { docs: [{ key: '/books/OL1M', cover_i: 11, isbn: ['9780000000001'], language: ['eng'] }] } })] }],
      [/isbn\/9780345539786/, { key: '/books/OL9M', title: 'Red Rising', number_of_pages: 400, covers: [99], publishers: ['Del Rey'], publish_date: '2014', physical_format: 'Paperback', isbn_13: ['9780345539793', '9780345539786'], works: [{ key: '/works/OL1W' }] }],
    ]);
    const c = (await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539786'))!;
    expect(c).toMatchObject({ edition: 'OL9M', isbn: '9780345539786', coverId: 99, pages: 400 });
    expect(c.exact).toMatchObject({ key: 'OL9M', isbn: '9780345539786', publisher: 'Del Rey', year: '2014', pages: 400, coverId: 99, format: 'Paperback' });
  });

  test('an ISBN the search index has not caught up with is still found through its edition record', async () => {
    const { fetcher } = server([
      [/search\.json\?.*q=isbn/, { docs: [] }],
      [/search\.json/, { docs: [doc(1, { title: 'Red Rising' })] }],
      [/works\/OL1W\.json/, { title: 'Red Rising' }],
      [/isbn\/9780345539786/, { key: '/books/OL9M', number_of_pages: 400, covers: [99], publishers: ['Del Rey'], works: [{ key: '/works/OL1W' }] }],
    ]);
    expect(await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539786')).toMatchObject({ work: 'OL1W', title: 'Red Rising', edition: 'OL9M', isbn: '9780345539786', coverId: 99, pages: 400 });
  });

  test('without the edition record, the search entry is enough', async () => {
    const { fetcher } = server([[/search\.json/, { docs: [doc(1, { number_of_pages_median: 380 })] }]]);
    expect(await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539786')).toMatchObject({ work: 'OL1W', pages: 380, publisher: '' });
  });
});

describe('toCard', () => {
  test('the series from the catalogue', () => {
    expect(toCard(doc(2, { title: 'Golden Son', series_name: ['Red Rising'], series_position: ['2'] }))!.series).toEqual({ name: 'Red Rising', position: 2 });
  });
  test('the series from the title, or a series: subject tag', () => {
    expect(toCard(doc(2, { title: 'Golden Son (Red Rising, #2)' }))).toMatchObject({ title: 'Golden Son', series: { name: 'Red Rising', position: 2 } });
    expect(toCard(doc(2, { subject: ['series:Red_Rising'] }))!.series).toEqual({ name: 'Red Rising', position: null });
  });
  test("a work filed under its original title shows the English edition's", () => {
    const c = toCard(doc(5, { title: 'Der Process', editions: { docs: [{ key: '/books/OL5M', title: 'The Trial', language: ['eng'] }] } }))!;
    expect(c).toMatchObject({ title: 'The Trial', edition: 'OL5M', foreign: false });
  });
  test('a foreign-only edition is flagged; no key or title is null', () => {
    expect(toCard(doc(6, { editions: { docs: [{ key: '/books/OL6M', title: 'Livre', language: ['fre'] }] } }))!.foreign).toBe(true);
    expect(toCard({ title: 'No key' })).toBeNull();
    expect(toCard({ key: '/works/OL1W' })).toBeNull();
  });
});

describe('subjectsOf and coverUrl', () => {
  test('subjects: junk and duplicates removed', () => {
    expect(subjectsOf(['Science fiction', 'science fiction', 'Fiction', 'nyt:bestseller', 'Large type books', 'genre:Dystopias'])).toEqual(['Science fiction', 'Dystopias']);
  });
  test('subjects: long, non-ASCII or missing are dropped; at most sixteen', () => {
    expect(subjectsOf(['x'.repeat(41), 'Ciencia ficción'])).toEqual([]);
    expect(subjectsOf()).toEqual([]);
    expect(subjectsOf(Array.from({ length: 30 }, (_, i) => `Subject ${i}`))).toHaveLength(16);
  });
  test('cover URLs ask for no placeholder image', () => {
    expect(coverUrl(8407136)).toBe('https://covers.openlibrary.org/b/id/8407136-M.jpg?default=false');
    expect(coverUrl('1', 'L')).toMatch(/1-L\.jpg/);
  });
});

describe('authorKey', () => {
  const ask = (docs: object[], name = 'Neil Gaiman') => {
    const { fetcher, seen } = server([[/search\.json/, { docs }]]);
    return { key: createCatalog({ cache: memory(), fetcher }).authorKey(name), seen };
  };

  test('finds an author by name, whichever place they have on the book', async () => {
    const { key, seen } = ask([doc(1), doc(2, { author_name: ['Terry Pratchett', 'Neil  Gaiman'], author_key: ['OL25712A', 'OL53305A'] })]);
    expect(await key).toBe('OL53305A');
    expect(decodeURIComponent(seen[0])).toContain('author:"Neil Gaiman"');
  });

  test('never settles for a different name', async () => {
    expect(await ask([doc(1), doc(2, { author_name: ['Neil Gaiman Fan Club'], author_key: ['OL1A'] })]).key).toBe('');
  });

  test('asks nothing without a name', async () => {
    const { key, seen } = ask([doc(1)], ' ');
    expect(await key).toBe('');
    expect(seen).toEqual([]);
  });
});
