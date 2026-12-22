import { describe, expect, test } from '@jest/globals';
import { createCatalog, type CatalogCache } from '../lib/catalog';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import { search } from '../lib/discover';
import { readBarcode } from '../lib/isbn';
import { putScanned, takeScanned } from '../lib/scanned';
import { memoryDb, seed } from './sqlite';

const memory = (): CatalogCache => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }) };
};

describe('scanning a barcode from Discover', () => {
  test('a scanned ISBN is handed back once, to whichever screen opened the scanner', () => {
    expect(takeScanned()).toBeNull();
    putScanned('9780593135204');
    expect(takeScanned()).toBe('9780593135204');
    expect(takeScanned()).toBeNull();
  });

  test('the scanned ISBN, searched as Discover does, looks up that one edition', async () => {
    const r = readBarcode('9780593135204');
    if ('problem' in r) throw new Error(r.problem);
    const urls: string[] = [];
    const fetcher = (async (url: string) => {
      urls.push(String(url));
      if (String(url).includes('/isbn/')) return new Response(JSON.stringify({ key: '/books/OL1M', title: 'Project Hail Mary', number_of_pages: 496 }));
      return new Response(JSON.stringify({ docs: [{ key: '/works/OL9W', title: 'Project Hail Mary', author_name: ['Andy Weir'], author_key: ['OL1A'], cover_i: 9, language: ['eng'] }] }));
    }) as unknown as typeof fetch;
    const db = memoryDb();
    importLibrary(db, seed());
    const found = await search(createCatalog({ cache: memory(), fetcher }), readLibrary(db), r.isbn);
    expect(found.map((c) => c.title)).toEqual(['Project Hail Mary']);
    expect(found[0].pages).toBe(496);
    expect(urls.some((u) => decodeURIComponent(u).includes(`isbn:${r.isbn}`))).toBe(true);
  });
});
