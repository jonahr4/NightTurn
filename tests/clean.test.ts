import { describe, expect, test } from '@jest/globals';
import { checkRange, checkSeconds, cleanCover, cleanHistory, cleanMeta, cleanSeries, cleanSplits, isInt, need, olKey, round2, text, uid } from '../lib/clean';

describe('need', () => {
  test('passes when the condition holds', () => {
    expect(() => need(1, 'no')).not.toThrow();
  });
  test.each([[0], [''], [null], [undefined], [false]])('throws the given message for %p', (v) => {
    expect(() => need(v, 'Write something first.')).toThrow('Write something first.');
  });
});

describe('isInt', () => {
  test('whole numbers in range', () => {
    expect(isInt(0)).toBe(true);
    expect(isInt(380)).toBe(true);
  });
  test.each([[-1], [1.5], [Number.NaN], ['5'], [null], [100001]])('rejects %p by default', (v) => {
    expect(isInt(v)).toBe(false);
  });
  test('custom bounds are inclusive', () => {
    expect(isInt(5, 0, 5)).toBe(true);
    expect(isInt(6, 0, 5)).toBe(false);
    expect(isInt(0, 1)).toBe(false);
  });
});

describe('text', () => {
  test('trims', () => {
    expect(text('  Red Rising  ')).toBe('Red Rising');
  });
  test('turns nothing into an empty string', () => {
    expect(text(null)).toBe('');
    expect(text(undefined)).toBe('');
  });
  test('caps length, default 300', () => {
    expect(text('x'.repeat(400))).toHaveLength(300);
    expect(text('abcdef', 3)).toBe('abc');
  });
  test('stringifies numbers', () => {
    expect(text(42)).toBe('42');
  });
});

describe('round2', () => {
  test('rounds to hundredths', () => {
    expect(round2(67.8888)).toBe(67.89);
  });
  test('whole numbers and zero pass through', () => {
    expect(round2(5)).toBe(5);
    expect(round2(0)).toBe(0);
  });
  test('negative numbers', () => {
    expect(round2(-1.234)).toBe(-1.23);
  });
});

describe('uid', () => {
  test('starts with the prefix', () => {
    expect(uid('s')).toMatch(/^s[0-9a-z]+$/);
  });
  test('does not repeat across many calls', () => {
    expect(new Set(Array.from({ length: 2000 }, () => uid('b'))).size).toBe(2000);
  });
  test('an empty prefix still gives an id', () => {
    expect(uid('').length).toBeGreaterThan(5);
  });
});

describe('olKey', () => {
  test('accepts a key of the right kind', () => {
    expect(olKey('OL17339154W', 'W')).toBe('OL17339154W');
    expect(olKey('OL7621609A', 'A')).toBe('OL7621609A');
  });
  test.each([['OL1M', 'W'], ['/works/OL1W', 'W'], ['ol1w', 'W'], [123, 'W'], ['OLW', 'W']])('rejects %p as %s', (v, letter) => {
    expect(olKey(v, letter as 'W')).toBe('');
  });
});

describe('cleanHistory', () => {
  const history = { started: '2020-01-03', finished: '2020-01-19', days: 16, score: 8.5, rescore: null };
  test('keeps a history object exactly', () => {
    expect(cleanHistory(history)).toEqual(history);
  });
  test('returns a copy, not the same object', () => {
    expect(cleanHistory(history)).not.toBe(history);
  });
  test.each([[null], [undefined], ['8/10'], [9], [[1, 2]], [{}]])('drops %p', (v) => {
    expect(cleanHistory(v)).toBeUndefined();
  });
  test('drops something that cannot be stored as JSON', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(cleanHistory(loop)).toBeUndefined();
  });
});

describe('cleanMeta', () => {
  test('keeps known catalogue fields', () => {
    expect(cleanMeta({ work: 'OL1W', isbn: '9780345539786', year: 2014, subjects: ['Science fiction'] })).toEqual({ work: 'OL1W', isbn: '9780345539786', year: 2014, subjects: ['Science fiction'] });
  });
  test('keeps history beside them', () => {
    expect(cleanMeta({ work: 'OL1W', history: { score: 9 } })).toEqual({ work: 'OL1W', history: { score: 9 } });
  });
  test('drops unknown fields and bad values', () => {
    expect(cleanMeta({ work: 'nope', isbn: '123', year: 0, rating: 9, secret: 'x', subjects: [] })).toBeUndefined();
  });
  test('caps long text and lists', () => {
    const m = cleanMeta({ description: 'd'.repeat(5000), subjects: Array.from({ length: 40 }, (_, i) => `s${i}`) })!;
    expect(m.description).toHaveLength(4000);
    expect(m.subjects).toHaveLength(24);
  });
  test('author keys must be author keys', () => {
    expect(cleanMeta({ author_keys: ['OL1A', 'OL2W', 'junk'] })).toEqual({ author_keys: ['OL1A'] });
  });
  test.each([[null], ['meta'], [5]])('nothing usable from %p', (v) => {
    expect(cleanMeta(v)).toBeUndefined();
  });
});

describe('cleanSeries', () => {
  test('a name and position', () => {
    expect(cleanSeries({ name: 'Red Rising', position: 2 })).toEqual({ name: 'Red Rising', position: 2 });
  });
  test('a position given as text', () => {
    expect(cleanSeries({ name: 'Dune', position: '1.5' })).toEqual({ name: 'Dune', position: 1.5 });
  });
  test.each([[0], [-1], [1000], ['x'], [null]])('position %p becomes null', (position) => {
    expect(cleanSeries({ name: 'Dune', position })).toEqual({ name: 'Dune', position: null });
  });
  test('no name, no series', () => {
    expect(cleanSeries({ name: '  ', position: 1 })).toBeUndefined();
    expect(cleanSeries(null)).toBeUndefined();
  });
});

describe('cleanCover', () => {
  test('stored forms pass through', () => {
    expect(cleanCover('ol:8407136')).toBe('ol:8407136');
    expect(cleanCover('file:c1a2.jpg')).toBe('file:c1a2.jpg');
  });
  test("the web app's cover paths are converted", () => {
    expect(cleanCover('/covers/ol-8407136.jpg')).toBe('ol:8407136');
  });
  test.each([['https://evil.example/x.jpg'], ['file:../../etc/passwd'], ['file:x.gif'], ['ol:abc'], [42], [null], ['']])('rejects %p', (v) => {
    expect(cleanCover(v)).toBe('');
  });
});

describe('checkRange', () => {
  test('a forward range inside the book', () => {
    expect(() => checkRange(380, 286, 316)).not.toThrow();
  });
  test('a book of unknown length takes any forward range', () => {
    expect(() => checkRange(0, 0, 5000)).not.toThrow();
  });
  test('stopping before starting', () => {
    expect(() => checkRange(380, 300, 300)).toThrow(/after the starting page/);
  });
  test('past the last page', () => {
    expect(() => checkRange(380, 370, 381)).toThrow('This book ends at page 380.');
  });
  test('fractions and negatives', () => {
    expect(() => checkRange(380, 1.5, 10)).toThrow(/whole numbers/);
    expect(() => checkRange(380, -1, 10)).toThrow(/whole numbers/);
  });
});

describe('checkSeconds', () => {
  test('between a second and a day', () => {
    expect(() => checkSeconds(1)).not.toThrow();
    expect(() => checkSeconds(86400)).not.toThrow();
  });
  test('no time at all is allowed (logged by hand)', () => {
    expect(() => checkSeconds(null)).not.toThrow();
  });
  test.each([[0], [-5], [86401], [Number.NaN], [Infinity]])('rejects %p', (v) => {
    expect(() => checkSeconds(v)).toThrow(/between 1 second and 24 hours/);
  });
});

describe('cleanSplits', () => {
  const laps = [{ pages: 10, seconds: 590 }, { pages: 10, seconds: 610 }];
  test('kept when they add up to the session', () => {
    expect(cleanSplits(laps, 20, 1200)).toEqual(laps);
  });
  test('a second of rounding per lap is allowed', () => {
    expect(cleanSplits(laps, 20, 1203)).toEqual(laps);
    expect(cleanSplits(laps, 20, 1204)).toBeNull();
  });
  test('dropped when pages disagree', () => {
    expect(cleanSplits(laps, 21, 1200)).toBeNull();
  });
  test('dropped for an untimed session, or junk', () => {
    expect(cleanSplits(laps, 20, null)).toBeNull();
    expect(cleanSplits([], 20, 1200)).toBeNull();
    expect(cleanSplits('laps', 20, 1200)).toBeNull();
    expect(cleanSplits([{ pages: 0, seconds: 5 }], 0, 5)).toBeNull();
  });
});
