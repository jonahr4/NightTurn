// Edition changes (setEdition) and catalogue enrichment (enrichBook).
import { describe, expect, test } from '@jest/globals';
import { importLibrary } from '../lib/db/import';
import { readLibrary } from '../lib/db/read';
import * as W from '../lib/db/write';
import { memoryDb, seed } from './sqlite';

type Db = ReturnType<typeof memoryDb>;
const loaded = () => {
  const db = memoryDb();
  importLibrary(db, seed());
  return db;
};
const book = (db: Db, id: string) => readLibrary(db).books.find((b) => b.id === id)!;
const history = { started: '2020-05-01', finished: '2020-05-12', score: 7 };

describe('setEdition', () => {
  test('a chosen edition replaces cover, length and catalogue facts', () => {
    const db = loaded();
    W.setEdition(db, 'b2', { meta: { work: 'OL2W', edition: 'OL22M', isbn: '9780000000002' }, cover: 'ol:22', total_pages: 400 });
    expect(book(db, 'b2')).toMatchObject({ cover: 'ol:22', total_pages: 400 });
    expect(book(db, 'b2').meta).toEqual({ work: 'OL2W', edition: 'OL22M', isbn: '9780000000002' });
  });

  test('another edition of the same work keeps the work facts it does not replace', () => {
    const db = loaded();
    const work = book(db, 'b1').meta!.work!;
    const before = book(db, 'b1').meta!;
    W.setEdition(db, 'b1', { meta: { work, edition: 'OL99M' } });
    expect(book(db, 'b1').meta).toMatchObject({ ...before, edition: 'OL99M' });
  });

  test('pre-app history survives any edition change', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'h', title: 'Old Read', shelf: 'read', total_pages: 300, finished: '2020-05-12', meta: { work: 'OL1W', history } });
    W.setEdition(db, 'h', { meta: { work: 'OL2W' }, total_pages: 320 });
    expect(book(db, 'h').meta).toEqual({ work: 'OL2W', history });
  });

  test('a finished book moves its bookmark to the new last page', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'r', title: 'Done', shelf: 'read', total_pages: 300, finished: '2020-05-12' });
    W.setEdition(db, 'r', { total_pages: 320 });
    expect(book(db, 'r')).toMatchObject({ total_pages: 320, current_page: 320 });
  });

  test('a shorter edition cannot strand pages already read', () => {
    const db = loaded();
    W.setEdition(db, 'b1', { total_pages: 250 });
    expect(book(db, 'b1').total_pages).toBe(380);
  });

  test('a shorter edition keeps the length marked as estimated if it was', () => {
    const db = loaded();
    W.logSession(db, { id: 'sf', book_id: 'b2', at: '2026-12-07T03:00:00Z', start_page: 0, end_page: 300, seconds: 18000 });
    W.setEdition(db, 'b2', { meta: { work: 'OL2W' }, total_pages: 250 });
    expect(book(db, 'b2').meta?.pages_estimated).toBe(true);
  });

  test('a fractional page count is refused; a missing book is an error', () => {
    const db = loaded();
    expect(() => W.setEdition(db, 'b2', { total_pages: 400.5 })).toThrow(/whole number/);
    expect(() => W.setEdition(db, 'nope', { total_pages: 400 })).toThrow(/no longer exists/);
  });

  test('a bad cover from the catalogue keeps the cover the book had', () => {
    const db = loaded();
    W.setEdition(db, 'b1', { cover: 'https://example.com/x.jpg' });
    expect(book(db, 'b1').cover).toBe('ol:8407136');
  });

  test('history offered by a lookup is ignored', () => {
    const db = loaded();
    W.setEdition(db, 'b2', { meta: { work: 'OL2W', history: { score: 10 } } });
    expect(book(db, 'b2').meta?.history).toBeUndefined();
  });
});

describe('enrichBook', () => {
  test('fills a missing cover, length, author and series', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'x', title: 'Morning Star' });
    W.enrichBook(db, 'x', { meta: { work: 'OL3W', checked: '2026-12-08' }, cover: 'ol:33', total_pages: 525, author: 'Pierce Brown', series: { name: 'Red Rising', position: 3 } });
    expect(book(db, 'x')).toMatchObject({ cover: 'ol:33', total_pages: 525, author: 'Pierce Brown', series: { name: 'Red Rising', position: 3 } });
    expect(book(db, 'x').meta).toEqual({ work: 'OL3W', checked: '2026-12-08', pages_estimated: true });
  });

  test('never overwrites what is already recorded', () => {
    const db = loaded();
    const before = book(db, 'b1');
    W.enrichBook(db, 'b1', { meta: { work: 'OL1W', year: 1900 }, cover: 'ol:1', total_pages: 999, author: 'Somebody Else', series: { name: 'Other', position: 9 } });
    const after = book(db, 'b1');
    expect(after).toMatchObject({ cover: before.cover, total_pages: before.total_pages, author: before.author });
    expect(after.meta!.work).toBe(before.meta!.work);
    expect(after.meta!.year).toBe(before.meta!.year);
  });

  test('a length shorter than the bookmark is not taken', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'x', title: 'X' });
    W.logSession(db, { id: 's', book_id: 'x', at: '2026-12-07T03:00:00Z', start_page: 0, end_page: 50, seconds: 3000 });
    W.enrichBook(db, 'x', { total_pages: 40 });
    expect(book(db, 'x').total_pages).toBe(0);
  });

  test('"nothing found" is remembered, so the book is not asked about again soon', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'x', title: 'Obscure' });
    W.enrichBook(db, 'x', { meta: { checked: '2026-12-08' } });
    expect(book(db, 'x').meta).toEqual({ checked: '2026-12-08' });
  });

  test('keeps history, and a lookup cannot add any', () => {
    const db = memoryDb();
    W.addBook(db, { id: 'h', title: 'Old Read', meta: { history } });
    W.addBook(db, { id: 'n', title: 'New' });
    W.enrichBook(db, 'h', { meta: { work: 'OL4W', history: { score: 1 } } });
    W.enrichBook(db, 'n', { meta: { history: { score: 1 } } });
    expect(book(db, 'h').meta).toEqual({ work: 'OL4W', history });
    expect(book(db, 'n').meta).toBeUndefined();
  });

  test('a missing book is an error', () => {
    expect(() => W.enrichBook(memoryDb(), 'nope', {})).toThrow(/no longer exists/);
  });
});
