// The scan flow behind the OCR interface: no camera, no recogniser, no files.
import { describe, expect, jest, test } from '@jest/globals';
import { measurePage, samplePages, type PageReader } from '../lib/ocr';

const lines = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `line ${i} of a page with ten words in it`, confidence: 1 }));
const reader = (out: ReturnType<typeof lines> | Error): PageReader => ({ read: async () => { if (out instanceof Error) throw out; return out; } });

describe('measurePage', () => {
  test('counts the page, judges it, and deletes the photo', async () => {
    const remove = jest.fn();
    const r = await measurePage(reader(lines(30)), 'file:///tmp/p.jpg', { title: 'x' }, [], remove);
    expect(r.count.words).toBe(300);
    expect(r.verdict).toEqual({ ok: true });
    expect(remove).toHaveBeenCalledWith('file:///tmp/p.jpg');
  });

  test('the photo is deleted even when recognition fails', async () => {
    const remove = jest.fn();
    await expect(measurePage(reader(new Error('Vision fell over')), 'file:///tmp/p.jpg', {}, [], remove)).rejects.toThrow('Vision fell over');
    expect(remove).toHaveBeenCalledTimes(1);
  });

  test('a failure to delete does not lose the count', async () => {
    const r = await measurePage(reader(lines(30)), 'file:///tmp/p.jpg', {}, [], () => { throw new Error('gone already'); });
    expect(r.count.words).toBe(300);
  });

  test('judged against the pages already accepted', async () => {
    const r = await measurePage(reader(lines(12)), 'u', {}, [300, 310], () => {});
    expect(r.verdict).toMatchObject({ ok: false, problem: 'light' });
  });
});

describe('samplePages', () => {
  test('early, middle and late in the book', () => {
    expect(samplePages(300)).toEqual([45, 150, 255]);
  });
  test('no page count: no page numbers to suggest', () => {
    expect(samplePages(0)).toBeNull();
  });
  test('a very short book still gets three distinct pages', () => {
    expect(samplePages(10)).toEqual([2, 5, 9]);
    expect(samplePages(2)).toBeNull();
  });
});
