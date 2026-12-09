// Conflict resolution on its own: the same answer whichever device asks.
import { describe, expect, test } from '@jest/globals';
import { isNewer, resolve } from '../../lib/sync/resolve';
import type { SyncRecord } from '../../lib/sync/types';

const book = (version: number, device: string, fields: Record<string, unknown> = {}, deleted = false): SyncRecord => ({
  kind: 'book',
  id: 'b1',
  version,
  device,
  deleted,
  fields: deleted ? undefined : { title: 'Red Rising', current_page: 290, shelf: 'current', finished: '', rating: 0, ...fields },
});
const session = (version: number, device: string, deleted = false): SyncRecord => ({ kind: 'session', id: 's1', version, device, deleted, fields: deleted ? undefined : { pages: 10 } });

/** Both devices must reach the same answer. */
const agreed = (a: SyncRecord, b: SyncRecord) => {
  const one = resolve(a, b).winner;
  const other = resolve(b, a).winner;
  expect(one).toEqual(other);
  return one;
};

describe('isNewer', () => {
  test('the higher version is newer', () => {
    expect(isNewer({ version: 2, device: 'a' }, { version: 1, device: 'z' })).toBe(true);
    expect(isNewer({ version: 1, device: 'z' }, { version: 2, device: 'a' })).toBe(false);
  });

  test('equal versions are settled by device id, the same way everywhere', () => {
    expect(isNewer({ version: 5, device: 'phone' }, { version: 5, device: 'ipad' })).toBe(true);
    expect(isNewer({ version: 5, device: 'ipad' }, { version: 5, device: 'phone' })).toBe(false);
  });

  test('a record is not newer than itself', () => {
    expect(isNewer({ version: 5, device: 'phone' }, { version: 5, device: 'phone' })).toBe(false);
  });
});

describe('resolve', () => {
  test('the later edit wins', () => {
    expect(agreed(book(2, 'ipad', { rating: 4 }), book(1, 'phone', { rating: 2 })).fields!.rating).toBe(4);
  });

  test('settings: the later change wins', () => {
    const a: SyncRecord = { kind: 'setting', id: 'goals', version: 3, device: 'ipad', deleted: false, fields: { value: '{"books_year":50}' } };
    const b: SyncRecord = { ...a, version: 2, device: 'phone', fields: { value: '{"books_year":30}' } };
    expect(agreed(a, b)).toBe(a);
  });

  test('a session deletion beats an edit, even a later one', () => {
    expect(agreed(session(1, 'phone', true), session(9, 'ipad')).deleted).toBe(true);
  });

  test('two deletions: the later one, with nothing to merge', () => {
    const r = resolve(session(1, 'phone', true), session(2, 'ipad', true));
    expect(r).toEqual({ winner: session(2, 'ipad', true), merged: false });
  });

  test('a book conflict never moves the bookmark backwards', () => {
    // The phone read to 316 and finished nothing; the iPad, later, changed only the rating.
    const phone = book(1, 'phone', { current_page: 316 });
    const ipad = book(2, 'ipad', { rating: 5 });
    const { winner, merged } = resolve(ipad, phone);
    expect(merged).toBe(true);
    expect(winner.fields).toMatchObject({ rating: 5, current_page: 316 });
    expect(agreed(ipad, phone)).toEqual(winner);
  });

  test('the bookmark travels with its shelf and finish date', () => {
    const phone = book(1, 'phone', { current_page: 380, shelf: 'read', finished: '2026-12-10' });
    const ipad = book(2, 'ipad', { current_page: 300, rating: 5 });
    expect(agreed(phone, ipad).fields).toMatchObject({ current_page: 380, shelf: 'read', finished: '2026-12-10', rating: 5 });
  });

  test('no merge when the winner already read further', () => {
    expect(resolve(book(2, 'ipad', { current_page: 320 }), book(1, 'phone', { current_page: 316 })).merged).toBe(false);
  });

  test('a book deletion against an edit: the later one stands', () => {
    expect(agreed(book(3, 'phone', {}, true), book(2, 'ipad')).deleted).toBe(true);
    expect(agreed(book(1, 'phone', {}, true), book(2, 'ipad')).deleted).toBe(false);
  });

  test('a tie between devices is settled the same way on both', () => {
    expect(agreed(book(7, 'phone', { rating: 1 }), book(7, 'ipad', { rating: 3 })).device).toBe('phone');
  });
});
