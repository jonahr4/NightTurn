import { describe, expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanWords, countPage, countWords, estimate, judgePage, median, scanText, type OcrLine } from '../lib/words';

const box = (y: number, x = 0.1, w = 0.8) => ({ x, y, w, h: 0.025 });
/** A page of body lines, top to bottom, 0.035 apart, starting at `top`. */
const body = (texts: string[], top = 0.1): OcrLine[] => texts.map((text, i) => ({ text, confidence: 1, box: box(top + i * 0.035) }));
const prose = (n: number) => Array.from({ length: n }, (_, i) => `the reader turned page ${i} and kept going until`);

describe('countWords', () => {
  test('counts plain words', () => {
    expect(countWords('It was a bright cold day in April.')).toBe(8);
  });

  test('empty, whitespace and punctuation alone count as nothing', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   \n\t ')).toBe(0);
    expect(countWords('* * *  ...  —  "')).toBe(0);
  });

  test('a word broken across lines with a hyphen is one word', () => {
    expect(countWords('an exam-\nple of it')).toBe(4);
    expect(countWords('an exam‐\n  ple of it')).toBe(4);
    expect(countWords('soft­hyphen')).toBe(1);
  });

  test('hyphenated compounds and contractions are one word, dashes separate', () => {
    expect(countWords("a well-known man didn't stop")).toBe(5);
    expect(countWords('she said—and then stopped–twice')).toBe(6);
    expect(countWords('wait--what')).toBe(2);
  });

  test('numbers and accented words count', () => {
    expect(countWords('In 1984 the café closed')).toBe(5);
  });
});

describe('countPage', () => {
  test('a clean page counts every body line', () => {
    const c = countPage(body(prose(30)));
    expect(c.words).toBe(30 * 9);
    expect(c.dropped).toEqual([]);
    expect(c.confidence).toBe(1);
    expect(c.spread).toBe(false);
  });

  test('empty OCR gives zero words and no confidence', () => {
    expect(countPage([])).toMatchObject({ words: 0, confidence: null, lines: 0 });
    expect(countPage([{ text: '   ' }])).toMatchObject({ words: 0, lines: 0 });
  });

  test('a page number at the foot and a running head with a number are dropped', () => {
    const lines = [{ text: '112 THE HOBBIT', confidence: 1, box: box(0.04) }, ...body(prose(20), 0.1), { text: '112', confidence: 1, box: box(0.95, 0.48, 0.04) }];
    const c = countPage(lines);
    expect(c.words).toBe(20 * 9);
    expect(c.dropped).toEqual(['112 THE HOBBIT', '112']);
  });

  test('a running head with the book title or author is dropped, with or without boxes', () => {
    const plain = (texts: string[]) => texts.map((text) => ({ text }));
    expect(countPage(plain(['Red Rising', ...prose(10)]), { title: 'Red Rising', author: 'Pierce Brown' }).words).toBe(90);
    expect(countPage(plain(['PIERCE BROWN', ...prose(10)]), { title: 'Red Rising', author: 'Pierce Brown' }).words).toBe(90);
    expect(countPage(plain([...prose(10), 'Chapter 3 · 41']), {}).words).toBe(90);
  });

  test('a short all-caps line at the top is a header; the same words mid-page are kept', () => {
    expect(countPage(body(['CHAPTER SEVEN', ...prose(10)])).words).toBe(90);
    expect(countPage(body([...prose(5), 'STOP RIGHT THERE', ...prose(5)])).words).toBe(93);
  });

  test('a short line set apart by a wide gap at the top is a header', () => {
    const lines = [{ text: 'The Long Night', confidence: 1, box: box(0.02) }, ...body(prose(10), 0.12)];
    expect(countPage(lines).words).toBe(90);
    // Same line, normal spacing: it is the first line of text and stays.
    expect(countPage(body(['The Long Night', ...prose(10)])).words).toBe(93);
  });

  test('a very short page keeps its lines rather than stripping everything', () => {
    expect(countPage([{ text: 'THE END' }]).words).toBe(2);
  });

  test('hyphenated line breaks across OCR lines are joined', () => {
    expect(countPage([{ text: 'a dis-' }, { text: 'tance away' }]).words).toBe(3);
  });

  test('lines are read top to bottom by their boxes', () => {
    const lines = [...body(prose(10), 0.1)].reverse();
    lines.push({ text: '7', confidence: 1, box: box(0.02, 0.48, 0.04) });
    const c = countPage(lines);
    expect(c.words).toBe(90);
    expect(c.dropped).toEqual(['7']);
  });

  test('confidence is weighted by how much text each line holds', () => {
    const c = countPage([
      { text: 'one two three four five six seven eight', confidence: 1 },
      { text: 'xx', confidence: 0 },
    ]);
    expect(c.confidence).toBeCloseTo(32 / 34, 3);
  });

  test('two columns of lines means a two-page spread', () => {
    const left = Array.from({ length: 12 }, (_, i) => ({ text: 'words on the left page here', confidence: 1, box: { x: 0.05, y: 0.1 + i * 0.05, w: 0.4, h: 0.02 } }));
    const right = left.map((l) => ({ ...l, box: { ...l.box, x: 0.55 } }));
    expect(countPage([...left, ...right]).spread).toBe(true);
    expect(countPage(left).spread).toBe(false);
  });
});

describe('judgePage', () => {
  const page = (words: number, confidence: number | null = 1, spread = false) => ({ words, confidence, spread, dropped: [], lines: 30, shaky: 0, ragged: false });

  test('a full, sharp page is accepted', () => {
    expect(judgePage(page(280), [])).toEqual({ ok: true });
    expect(judgePage(page(280, null), [300, 290])).toEqual({ ok: true });
  });

  test('no text: ask for another page, no override', () => {
    expect(judgePage(page(0), [])).toMatchObject({ ok: false, problem: 'empty', override: false });
  });

  test('low confidence reads as blurry, no override', () => {
    expect(judgePage(page(250, 0.3), [])).toMatchObject({ ok: false, problem: 'blurry', override: false });
  });

  test('many unsure lines, or unsure and ragged, reads as blurry even when the mean looks fine', () => {
    expect(judgePage({ ...page(250, 0.9), shaky: 0.3 }, [])).toMatchObject({ ok: false, problem: 'blurry' });
    expect(judgePage({ ...page(250, 0.9), shaky: 0.15, ragged: true }, [])).toMatchObject({ ok: false, problem: 'blurry' });
    expect(judgePage({ ...page(250, 0.95), shaky: 0.08 }, [])).toEqual({ ok: true });
    // Poetry: ragged but read cleanly.
    expect(judgePage({ ...page(120), ragged: true }, [])).toEqual({ ok: true });
  });

  test('a spread asks for one page at a time', () => {
    expect(judgePage(page(560, 1, true), [])).toMatchObject({ ok: false, problem: 'spread', override: false });
  });

  test('a light page (chapter opening, illustration) can be overridden', () => {
    const v = judgePage(page(42), []);
    expect(v).toMatchObject({ ok: false, problem: 'light', override: true });
    expect(!v.ok && v.message).toMatch(/42 words/);
  });

  test('a page far under the others is light even above the floor', () => {
    expect(judgePage(page(130), [300, 310])).toMatchObject({ ok: false, problem: 'light', override: true });
    expect(judgePage(page(250), [300, 310])).toEqual({ ok: true });
  });
});

describe('median and estimate', () => {
  test('median of odd, even, one and none', () => {
    expect(median([300, 100, 200])).toBe(200);
    expect(median([300, 100, 200, 400])).toBe(250);
    expect(median([280])).toBe(280);
    expect(median([])).toBeNull();
  });

  test('an outlier page does not drag the estimate', () => {
    expect(estimate([280, 290, 610], '2026-12-09')).toEqual({ per_page: 290, samples: [280, 290, 610], at: '2026-12-09' });
  });

  test('one sample is its own estimate', () => {
    expect(estimate([275], '2026-12-09')?.per_page).toBe(275);
  });

  test('no usable samples, no estimate', () => {
    expect(estimate([], '2026-12-09')).toBeNull();
    expect(estimate([0, -4, 2.5], '2026-12-09')).toBeNull();
  });

  test('rounds a half-way median', () => {
    expect(estimate([281, 290], '2026-12-09')?.per_page).toBe(286);
  });
});

describe('cleanWords', () => {
  test('keeps a valid scan and recomputes the estimate from its samples', () => {
    expect(cleanWords({ per_page: 9999, samples: [280, 290, 300], at: '2026-12-09' })).toEqual({ per_page: 290, samples: [280, 290, 300], at: '2026-12-09' });
  });

  test.each([[null], ['x'], [{}], [{ samples: [], at: '2026-12-09' }], [{ samples: [280], at: 'yesterday' }], [{ samples: [280, 'a'], at: '2026-12-09' }], [{ samples: [99999], at: '2026-12-09' }]])('rejects %p', (v) => {
    expect(cleanWords(v)).toBeUndefined();
  });

  test('keeps at most ten samples', () => {
    expect(cleanWords({ samples: Array(14).fill(250), at: '2026-12-09' })?.samples).toHaveLength(10);
  });
});

describe('scanText', () => {
  test('says it is approximate and how many pages it came from', () => {
    expect(scanText({ per_page: 285, samples: [280, 285, 300], at: '2026-12-09' })).toBe('~285 words a page, from 3 pages');
    expect(scanText({ per_page: 1200, samples: [1200], at: '2026-12-09' })).toBe('~1,200 words a page, from 1 page');
  });
});

// Real Apple Vision output for rendered book pages with known word counts (see tests/fixtures/ocr).
describe('real recogniser output', () => {
  const fixture = (name: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures/ocr', `${name}.json`), 'utf8')) as { truth: number; lines: OcrLine[] };
  const book = { title: 'Pride and Prejudice', author: 'Jane Austen' };

  test.each(['paperback', 'dense', 'photo-tilted'])('%s: exact count, running head left out, accepted', (name) => {
    const f = fixture(name);
    const c = countPage(f.lines, book);
    expect(c.words).toBe(f.truth);
    expect(judgePage(c, [])).toEqual({ ok: true });
  });

  test('a soft but readable photo is within 1% and accepted', () => {
    const f = fixture('photo-soft');
    const c = countPage(f.lines, book);
    expect(Math.abs(c.words - f.truth) / f.truth).toBeLessThan(0.01);
    expect(judgePage(c, [])).toEqual({ ok: true });
  });

  test('a blurred photo that still yields fragments is refused as blurry, not offered as a light page', () => {
    expect(judgePage(countPage(fixture('blur5').lines, book), [])).toMatchObject({ ok: false, problem: 'blurry', override: false });
  });

  test('a chapter opening is light; a spread is caught', () => {
    expect(judgePage(countPage(fixture('chapter').lines, book), [])).toMatchObject({ problem: 'light' });
    expect(judgePage(countPage(fixture('spread').lines, book), [])).toMatchObject({ problem: 'spread' });
  });
});
