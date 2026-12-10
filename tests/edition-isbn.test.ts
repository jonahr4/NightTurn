// Finding your edition from an ISBN typed in on the book's Pages sheet.
import { describe, expect, test } from '@jest/globals';
import { createCatalog, Unreachable, type CatalogCache } from '../lib/catalog';
import { readTypedIsbn } from '../lib/editions';

const memory = (): CatalogCache => {
  const m = new Map<string, { body: string; at: number }>();
  return { get: (u) => m.get(u), set: (u, body, at) => void m.set(u, { body, at }) };
};
const answering = (routes: [RegExp, unknown][]) =>
  (async (url: string) => {
    const hit = routes.find(([re]) => re.test(url));
    return hit ? new Response(JSON.stringify(hit[1])) : new Response('', { status: 404 });
  }) as unknown as typeof fetch;

describe('readTypedIsbn', () => {
  test('an ISBN-13 with hyphens or spaces is read as its digits', () => {
    expect(readTypedIsbn('978-0-345-53978-6')).toBe('9780345539786');
    expect(readTypedIsbn(' 978 0345 539786 ')).toBe('9780345539786');
  });

  test('an ISBN-10 becomes its ISBN-13', () => {
    expect(readTypedIsbn('0-345-53978-0')).toBe('9780345539786');
  });

  test('a typo in the check digit is refused in plain words', () => {
    expect(() => readTypedIsbn('9780345539787')).toThrow('That ISBN has a typo. Check the digits against the book.');
  });

  test('empty, too short and non-ISBN text are refused', () => {
    expect(() => readTypedIsbn('')).toThrow('Type the ISBN from the back of the book or the copyright page.');
    expect(() => readTypedIsbn('12345')).toThrow('An ISBN has 10 or 13 digits.');
    expect(() => readTypedIsbn('red rising')).toThrow('An ISBN has 10 or 13 digits.');
  });
});

describe('editionByIsbn', () => {
  const record = { key: '/books/OL9M', title: 'Red Rising', publishers: ['Del Rey'], publish_date: 'January 28, 2014', number_of_pages: 382, covers: [99], physical_format: 'Paperback', works: [{ key: '/works/OL1W' }], languages: [{ key: '/languages/eng' }] };

  test('returns the edition with its page count and the work it belongs to', async () => {
    const fetcher = answering([[/\/isbn\/9780345539786\.json/, record]]);
    expect(await createCatalog({ cache: memory(), fetcher }).editionByIsbn('9780345539786')).toEqual({
      work: 'OL1W',
      edition: { key: 'OL9M', title: 'Red Rising', publisher: 'Del Rey', year: '2014', pages: 382, isbn: '9780345539786', coverId: 99, format: 'Paperback', audio: false, languages: ['eng'] },
    });
  });

  test('an ISBN Open Library does not know is null', async () => {
    expect(await createCatalog({ cache: memory(), fetcher: answering([]) }).editionByIsbn('9780000000002')).toBeNull();
  });

  test('offline with nothing cached says so', async () => {
    const offline = (async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    await expect(createCatalog({ cache: memory(), fetcher: offline }).editionByIsbn('9780345539786')).rejects.toBeInstanceOf(Unreachable);
  });
});
