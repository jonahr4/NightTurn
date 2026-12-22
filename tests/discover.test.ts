import { describe, expect, test } from '@jest/globals';
import { createCatalog, type CatalogCache } from '../lib/catalog';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import { forYou, popularNow, search, weight } from '../lib/discover';
import { memoryDb, seed } from './sqlite';

const doc = (n: number, over: object = {}) => ({ key: `/works/OL${n}W`, title: `Book ${n}`, author_name: ['Pierce Brown'], author_key: ['OL7621609A'], cover_i: n, language: ['eng'], ratings_average: 4.2, ratings_count: 40, ...over });
const memory = (): CatalogCache => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }) };
};
const answering = (docs: object[]) => (async () => new Response(JSON.stringify({ docs }))) as unknown as typeof fetch;
const lib = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return readLibrary(db);
};

describe('discovery', () => {
  test('owned books are marked in search and left out of picks; bundles are dropped', async () => {
    const catalog = createCatalog({ cache: memory(), fetcher: answering([doc(1, { title: 'Golden Son' }), doc(2, { title: 'Morning Star', series_name: ['Red Rising'], series_position: ['3'] }), doc(3, { title: 'Red Rising Box Set' })]) });
    const found = await search(catalog, lib(), 'red rising');
    expect(found.some((c) => c.title.includes('Box'))).toBe(false);
    const picks = await forYou(catalog, lib());
    const titles = picks.sections.flatMap((s) => s.cards.map((c) => c.title));
    expect(titles).toContain('Morning Star');
    expect(titles).not.toContain('Golden Son');
  });

  test('popular right now comes from the trending list, in English with covers, minus books already shelved', async () => {
    const works = [doc(11, { title: 'Golden Son' }), doc(12, { title: 'Atomic Habits' }), doc(13, { title: 'No Cover', cover_i: undefined }), doc(14, { title: 'Ein Buch', language: ['ger'] })];
    const fetcher = (async (url: string) => {
      expect(String(url)).toContain('/trending/weekly.json');
      return new Response(JSON.stringify({ works }));
    }) as unknown as typeof fetch;
    const shelf = await popularNow(createCatalog({ cache: memory(), fetcher }), lib());
    expect(shelf).toMatchObject({ kind: 'popular', title: 'Popular right now' });
    expect(shelf.cards.map((c) => c.title)).toEqual(['Atomic Habits']);
  });

  test('a stale answer is served when the network is gone', async () => {
    const cache = memory();
    let clock = 0;
    await createCatalog({ cache, fetcher: answering([doc(5)]), now: () => clock }).query({ q: 'x' });
    clock = 1e10;
    const offline = createCatalog({ cache, fetcher: (async () => { throw new TypeError('offline'); }) as typeof fetch, now: () => clock });
    expect((await offline.query({ q: 'x' }))[0].title).toBe('Book 5');
    await expect(offline.query({ q: 'never asked' })).rejects.toThrow(/Open Library/);
  });

  test('low ratings say nothing about taste', () => {
    const l = lib();
    expect(weight(l, { ...l.books[0], rating: 2 })).toBe(0);
    expect(weight(l, { ...l.books[0], rating: 5 })).toBeGreaterThan(weight(l, l.books[0]));
  });
});
