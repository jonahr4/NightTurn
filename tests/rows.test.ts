import { describe, expect, test } from '@jest/globals';
import { inRows } from '../lib/rows';

type I = { type: 'head'; name: string } | { type: 'book'; id: number };
const isBook = (i: I): i is Extract<I, { type: 'book' }> => i.type === 'book';
const b = (id: number): I => ({ type: 'book', id });
const h = (name: string): I => ({ type: 'head', name });

describe('covers in rows', () => {
  test('fills rows of three and keeps the remainder', () => {
    const out = inRows([1, 2, 3, 4, 5].map(b), isBook, 3);
    expect(out.map((r) => ('members' in r ? r.members.length : 0))).toEqual([3, 2]);
  });
  test('a group head always starts a new row', () => {
    const out = inRows([h('A'), b(1), b(2), h('B'), b(3)], isBook, 3);
    expect(out.map((r) => r.type)).toEqual(['head', 'row', 'head', 'row']);
    expect(out[1]).toMatchObject({ members: [{ id: 1 }, { id: 2 }] });
  });
  test('nothing in, nothing out', () => {
    expect(inRows([], isBook, 3)).toEqual([]);
  });
});
