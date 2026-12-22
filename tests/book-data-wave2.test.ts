// Book data, wave 2: the publisher's cover over photos of used copies, Google's grey stand-in caught, ISBNs for the
// trending shelf, and English only (results, descriptions, editions).
import { describe, expect, test } from '@jest/globals';
import { coverRef, createCatalog, shownCover, type CatalogCache } from '../lib/catalog';
import { search } from '../lib/discover';
import { englishPart, looksEnglish } from '../lib/english';
import { imageSize } from '../lib/google';
import type { Library } from '../lib/types';

const memory = (): CatalogCache => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }) };
};
const pngBytes = (w: number, h: number) => {
  const b = new Uint8Array(24);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  b.set([w >>> 24, (w >> 16) & 255, (w >> 8) & 255, w & 255, h >>> 24, (h >> 16) & 255, (h >> 8) & 255, h & 255], 16);
  return b;
};
// An APP0 segment, a DHT segment (C4, which carries no size), then the frame header.
const jpegBytes = (w: number, h: number) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc4, 0, 3, 0, 0xff, 0xc2, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0]);

type Answer = unknown | { status: number } | { bytes: Uint8Array };
function server(routes: [RegExp, Answer][]) {
  const seen: string[] = [];
  const fetcher = (async (url: string) => {
    seen.push(url);
    const hit = routes.find(([re]) => re.test(url));
    if (!hit) return new Response('', { status: 404 });
    const body = hit[1] as any;
    if (body && typeof body === 'object' && 'status' in body) return new Response('', { status: body.status });
    if (body && typeof body === 'object' && 'bytes' in body) return new Response(body.bytes as any);
    return new Response(JSON.stringify(body));
  }) as unknown as typeof fetch;
  return { fetcher, seen };
}
const REAL = { bytes: jpegBytes(300, 466) };
const GREY = { bytes: jpegBytes(128, 184) };

const olDoc = (over: object = {}) => ({ key: '/works/OL1W', title: 'Red Rising', author_name: ['Pierce Brown'], cover_i: 7, language: ['eng'], editions: { docs: [{ key: '/books/OL5M', language: ['eng'], cover_i: 55, isbn: ['9780345539786'] }] }, ...over });
const edition = { key: '/books/OL9M', number_of_pages: 382, covers: [99], publishers: ['Del Rey'], works: [{ key: '/works/OL1W' }] };

describe('image sizes', () => {
  test('PNG and JPEG (past segments that carry no size); anything else is unknown', () => {
    expect(imageSize(pngBytes(128, 170))).toEqual({ width: 128, height: 170 });
    expect(imageSize(jpegBytes(300, 466))).toEqual({ width: 300, height: 466 });
    expect(imageSize(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(imageSize(new Uint8Array(0))).toBeNull();
  });
});

describe('a scanned printing shows the publisher cover', () => {
  test("Open Library has a picture of the printing, Google has the publisher's: Google's shows, Open Library's stays as the fallback", async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [olDoc()] }],
      [/\/isbn\/9780345539793\.json/, edition],
      [/googleapis/, { status: 429 }],
      [/books\.google\.com\/books\/content/, REAL],
    ]);
    const c = (await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539793'))!;
    expect(c).toMatchObject({ cover: 'gb:9780345539793', coverId: 99, edition: 'OL9M' });
    expect(c.exact).toMatchObject({ key: 'OL9M', cover: 'gb:9780345539793', coverId: 99 });
    expect(coverRef(c)).toBe('gb:9780345539793');
    expect(shownCover(c)).toEqual({ cover: 'gb:9780345539793', fallback: 'ol:99' });
  });

  test("Google's grey stand-in (a JPEG) counts as no cover, so Open Library's picture of the printing shows", async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [olDoc()] }],
      [/\/isbn\/9780345539793\.json/, edition],
      [/googleapis/, { status: 429 }],
      [/books\.google\.com\/books\/content/, GREY],
    ]);
    const c = (await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539793'))!;
    expect(c).toMatchObject({ cover: '', coverId: 99 });
    expect(coverRef(c)).toBe('ol:99');
  });

  test("when Google can't be asked (offline, browser preview) Open Library's picture is kept", async () => {
    const { fetcher } = server([
      [/search\.json/, { docs: [olDoc()] }],
      [/\/isbn\/9780345539793\.json/, edition],
      [/googleapis/, { status: 429 }],
      [/books\.google\.com\/books\/content/, { status: 500 }],
    ]);
    const c = (await createCatalog({ cache: memory(), fetcher }).byIsbn('9780345539793'))!;
    expect(coverRef(c)).toBe('ol:99');
  });
});

describe('what a cover shows', () => {
  test("a printing with an ISBN shows Google's image first and Open Library's as the fallback", () => {
    expect(shownCover({ coverId: 55, isbn: '9780345539786' })).toEqual({ cover: 'gb:9780345539786', fallback: 'ol:55' });
    expect(shownCover({ coverId: 55 })).toEqual({ cover: 'ol:55', fallback: '' });
    expect(shownCover({ coverId: null, isbn: '9780345539786' })).toEqual({ cover: 'gb:9780345539786', fallback: '' });
    expect(shownCover({ coverId: null })).toEqual({ cover: '', fallback: '' });
  });
});

describe('the trending shelf', () => {
  test("gets each work's English printing and ISBN from one search, keeping the trending order", async () => {
    const { fetcher, seen } = server([
      [/trending\/weekly/, { works: [{ key: '/works/OL2W', title: 'B', cover_i: 2, language: ['eng'] }, { key: '/works/OL1W', title: 'A', cover_i: 1, language: ['eng'] }] }],
      [/search\.json/, { docs: [olDoc(), olDoc({ key: '/works/OL2W', title: 'B', editions: { docs: [{ key: '/books/OL6M', language: ['eng'], cover_i: 66, isbn: ['9781473646728'] }] } })] }],
    ]);
    const list = await createCatalog({ cache: memory(), fetcher }).trending(2);
    expect(list.map((c) => [c.work, c.isbn, c.coverId])).toEqual([
      ['OL2W', '9781473646728', 66],
      ['OL1W', '9780345539786', 55],
    ]);
    expect(decodeURIComponent(seen[1])).toContain('key:("/works/OL2W" OR "/works/OL1W")');
  });

  test('without that search the trending list still shows', async () => {
    const { fetcher } = server([
      [/trending\/weekly/, { works: [{ key: '/works/OL2W', title: 'B', cover_i: 2, language: ['eng'] }] }],
      [/search\.json/, { status: 500 }],
    ]);
    expect((await createCatalog({ cache: memory(), fetcher }).trending(1)).map((c) => c.coverId)).toEqual([2]);
  });
});

describe('English only', () => {
  const es = 'Darrow es un Rojo, un miembro de la casta más baja de la sociedad. Como los demás, trabaja todo el día en las minas de Marte para que algún día el planeta sea habitable para las generaciones futuras.';
  const de = 'Darrow ist ein Roter, ein Mitglied der untersten Kaste. Wie alle anderen arbeitet er den ganzen Tag in den Minen auf dem Mars, damit der Planet für die kommenden Generationen bewohnbar wird.';
  const fr = "Darrow est un Rouge, membre de la caste la plus basse. Comme les autres, il travaille toute la journée dans les mines de Mars pour que la planète soit un jour habitable pour les générations futures.";
  const en = 'Darrow is a Red, a member of the lowest caste in the color-coded society of the future. Like his fellow Reds, he works all day, believing that he and his people are making the surface of Mars livable.';

  test('reads English as English and other languages and scripts as not; short text passes', () => {
    expect(looksEnglish(en)).toBe(true);
    expect(looksEnglish(es)).toBe(false);
    expect(looksEnglish(de)).toBe(false);
    expect(looksEnglish(fr)).toBe(false);
    expect(looksEnglish('Дэрроу — красный, член низшей касты общества будущего. Он работает в шахтах Марса.')).toBe(false);
    expect(looksEnglish('El Hobbit')).toBe(true);
  });

  test('a description mixing languages keeps only its English part, wherever it sits', () => {
    // As Open Library has One Hundred Years of Solitude: Spanish, a "----" line, then English.
    expect(englishPart(`${es}\n\n----------\n\n${en}`)).toBe(en);
    // As it has The Name of the Rose: English, then an Italian paragraph, then a short Italian line.
    const it = "Ultima settimana del novembre 1327. Il novizio Adso da Melk accompagna in un'abbazia dell'alta Italia frate Guglielmo, che deve partecipare a un incontro con i delegati del papa.";
    expect(englishPart(`${en}\n\n${it}\n\nLa copertina dell'articolo può variare.`)).toBe(en);
    expect(englishPart(`${fr}\n\n${de}`)).toBe('');
    // As it has The Little Prince: French paragraphs, then a source line.
    expect(englishPart(`${fr}\n\n(Wikipedia)`)).toBe('');
    expect(englishPart('Darrow is a Red.')).toBe('Darrow is a Red.');
    expect(englishPart('')).toBe('');
  });

  test("a translation's description on the work is dropped for Google's English one", async () => {
    const { fetcher } = server([
      [/works\/OL1W\/ratings\.json/, { summary: { average: 4, count: 3 } }],
      [/works\/OL1W\.json/, { title: 'Red Rising', description: es }],
      [/search\.json/, { docs: [olDoc()] }],
      [/googleapis.*isbn%3A9780345539786/, { items: [{ id: 'g', volumeInfo: { title: 'Red Rising', description: en, language: 'en', industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780345539786' }] } }] }],
    ]);
    expect((await createCatalog({ cache: memory(), fetcher }).detail('OL1W'))!.description).toBe(en);
  });

  test('and with no English description at all, none is shown', async () => {
    const { fetcher } = server([
      [/works\/OL1W\/ratings\.json/, { summary: { average: 4, count: 3 } }],
      [/works\/OL1W\.json/, { title: 'Red Rising', description: de }],
      [/search\.json/, { docs: [olDoc()] }],
      [/googleapis/, { status: 429 }],
    ]);
    expect((await createCatalog({ cache: memory(), fetcher }).detail('OL1W'))!.description).toBe('');
  });

  test("editions: an untagged printing is kept only under the English title, even when few are tagged English", async () => {
    const { fetcher } = server([
      [/editions\.json/, { entries: [
        { key: '/books/OL1M', title: 'Red Rising', covers: [101], languages: [{ key: '/languages/eng' }] },
        { key: '/books/OL2M', title: 'Red Rising (Book 1)', covers: [102] },
        { key: '/books/OL3M', title: 'Amanecer rojo', covers: [103] },
        { key: '/books/OL4M', title: 'Red Rising', covers: [104], languages: [{ key: '/languages/spa' }] },
      ] }],
      [/search\.json/, { docs: [olDoc()] }],
      [/googleapis/, { status: 429 }],
    ]);
    expect((await createCatalog({ cache: memory(), fetcher }).editions('OL1W')).map((e) => e.key).sort()).toEqual(['OL1M', 'OL2M']);
  });

  test('search results are English books, unless nothing else matches', async () => {
    const lib = { books: [], sessions: [], hidden: [] } as unknown as Library;
    const both = server([[/search\.json/, { docs: [olDoc(), olDoc({ key: '/works/OL2W', title: 'Red Rising', language: ['spa'], editions: { docs: [{ key: '/books/OL8M', language: ['spa'] }] } })] }]]);
    expect((await search(createCatalog({ cache: memory(), fetcher: both.fetcher }), lib, 'red rising')).map((c) => c.work)).toEqual(['OL1W']);
    const only = server([[/search\.json/, { docs: [olDoc({ key: '/works/OL2W', language: ['spa'], editions: { docs: [{ key: '/books/OL8M', language: ['spa'] }] } })] }]]);
    expect((await search(createCatalog({ cache: memory(), fetcher: only.fetcher }), lib, 'red rising')).map((c) => c.work)).toEqual(['OL2W']);
  });
});
