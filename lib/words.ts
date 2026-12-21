// Words on a page, from what on-device text recognition read off a photo of it.
// Pure functions: the camera and the recogniser live behind lib/ocr, so all of this is
// tested without either.
import { isDay } from './dates';
import { count, plural } from './format';

/** Where a line sits on the photo, as fractions of its size, measured from the top left. */
export type Box = { x: number; y: number; w: number; h: number };
/** One line of recognised text. Confidence is 0 to 1 where the recogniser gives one. */
export type OcrLine = { text: string; confidence?: number; box?: Box };

export type PageCount = {
  words: number;
  /** Mean recognition confidence, weighted by how much text each line holds. */
  confidence: number | null;
  /** Lines left out of the count: page numbers and running heads. */
  dropped: string[];
  /** The lines fall into two columns: probably two facing pages in one photo. */
  spread: boolean;
  lines: number;
  /** Share of lines the recogniser was unsure of. */
  shaky: number;
  /** Most lines are much shorter than the longest: fragments, as from a blurred photo, or verse. */
  ragged: boolean;
};

/** A measured book: the median of the sampled pages, the samples, and the day they were taken. */
export type WordsScan = { per_page: number; samples: number[]; at: string };

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const HYPHENS = '-‐‑­';

export function countWords(text: string): number {
  const joined = text
    .replace(/­/g, '')
    .replace(new RegExp(`(\\p{L})[${HYPHENS}][ \\t]*\\r?\\n\\s*(?=\\p{L})`, 'gu'), '$1')
    .replace(/[–—―…]|--+/g, ' ');
  let n = 0;
  for (const token of joined.split(/\s+/)) if (LETTER_OR_DIGIT.test(token)) n++;
  return n;
}

const PAGE_NUMBER = /^[\s\-–—•·|]*\d{1,4}[\s\-–—•·|]*$/;
const ROMAN = /^[\s\-–—•·|]*[ivxlcdm]{1,7}[\s\-–—•·|]*$/i;
const NUMBERED = /^\d{1,4}\s+\S|\S\s+\d{1,4}$/;
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const wordsIn = (s: string) => s.split(/\s+/).filter((t) => LETTER_OR_DIGIT.test(t)).length;
const allCaps = (s: string) => {
  const letters = s.replace(/[^\p{L}]/gu, '');
  return letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
};

/** A short first or last line that is a running head or foot, not text. */
function isRunningLine(line: OcrLine, gap: number | null, typical: number | null, names: string[]): boolean {
  const n = wordsIn(line.text);
  if (n === 0 || n > 8) return false;
  if (NUMBERED.test(line.text.trim())) return true;
  const plain = squash(line.text);
  if (names.some((name) => plain === name)) return true;
  if (n <= 6 && allCaps(line.text)) return true;
  return gap !== null && typical !== null && gap > typical * 2;
}

export function countPage(raw: OcrLine[], book: { title?: string; author?: string } = {}): PageCount {
  let lines = raw.map((l) => ({ ...l, text: l.text.trim() })).filter((l) => l.text);
  if (lines.length && lines.every((l) => l.box)) lines = [...lines].sort((a, b) => a.box!.y - b.box!.y);

  // Confidence is judged on everything read, before anything is left out.
  let weight = 0;
  let sum = 0;
  for (const l of lines)
    if (typeof l.confidence === 'number') {
      const w = l.text.replace(/\s/g, '').length;
      weight += w;
      sum += w * l.confidence;
    }

  const drop = new Set<number>();
  const edge = (i: number) => i < 2 || i >= lines.length - 2;
  lines.forEach((l, i) => {
    if (PAGE_NUMBER.test(l.text) || (edge(i) && ROMAN.test(l.text))) drop.add(i);
  });
  const kept = lines.map((_, i) => i).filter((i) => !drop.has(i));
  // Too little on the page to tell a heading from the text: keep it all.
  if (kept.length >= 4) {
    const names = [book.title, book.author].map((s) => squash(s ?? '')).filter(Boolean);
    const tops = kept.map((i) => lines[i].box?.y);
    const gaps = tops.slice(1).map((y, k) => (y !== undefined && tops[k] !== undefined ? y - tops[k]! : null)).filter((g): g is number => g !== null);
    const typical = gaps.length >= 3 ? median(gaps) : null;
    const gapAt = (a: number, b: number) => (lines[a].box && lines[b].box ? Math.abs(lines[b].box!.y - lines[a].box!.y) : null);
    const [first, second] = [kept[0], kept[1]];
    const [last, before] = [kept[kept.length - 1], kept[kept.length - 2]];
    if (isRunningLine(lines[first], gapAt(first, second), typical, names)) drop.add(first);
    if (isRunningLine(lines[last], gapAt(before, last), typical, names)) drop.add(last);
  }

  const body = lines.filter((_, i) => !drop.has(i)).map((l) => l.text);
  const unsure = lines.filter((l) => typeof l.confidence === 'number' && l.confidence < UNSURE).length;
  const widths = lines.filter((l) => l.box).map((l) => l.box!.w);
  const ragged = widths.length >= 3 && median(widths)! < Math.max(...widths) * 0.5;
  let left = 0;
  let right = 0;
  for (const l of lines) {
    if (!l.box) continue;
    if (l.box.x + l.box.w < 0.5) left++;
    else if (l.box.x > 0.5) right++;
  }
  return {
    words: countWords(body.join('\n')),
    confidence: weight ? sum / weight : null,
    dropped: lines.filter((_, i) => drop.has(i)).map((l) => l.text),
    spread: left >= 5 && right >= 5 && left + right > lines.length * 0.7,
    lines: lines.length,
    shaky: lines.length ? unsure / lines.length : 0,
    ragged,
  };
}

export type Problem = 'empty' | 'blurry' | 'spread' | 'light';
export type Verdict = { ok: true } | { ok: false; problem: Problem; message: string; override: boolean };

/** Fewer words than this is not a full page of prose. */
export const LIGHT_PAGE = 80;
/** Below this mean confidence the photo is too soft to trust the count. */
export const BLURRY = 0.45;
/** A line read with less confidence than this is one the recogniser was unsure of. */
const UNSURE = 0.75;
/**
 * Apple Vision reports most lines at full confidence even on a soft photo, so the mean alone
 * misses blur. A blurred page shows up as many unsure lines, or some unsure lines that are
 * also fragments. Measured on real Vision output: tests/fixtures/ocr.
 */
const blurry = (p: PageCount) => (p.confidence !== null && p.confidence < BLURRY) || p.shaky > 0.25 || (p.ragged && p.shaky > 0.1);

/** Should this page's count go into the estimate? `accepted` are the counts kept so far. */
export function judgePage(page: PageCount, accepted: number[]): Verdict {
  if (page.words === 0)
    return { ok: false, problem: 'empty', message: 'No text found. If the page is full of text, hold the phone steady in good light and try again. Otherwise pick a page of text, not a blank or a picture.', override: false };
  if (blurry(page))
    return { ok: false, problem: 'blurry', message: 'The text came out too soft to count. Hold the phone steady, with the page flat and well lit, and try again.', override: false };
  if (page.spread) return { ok: false, problem: 'spread', message: 'That looks like two pages. Frame one page at a time.', override: false };
  if (page.words < LIGHT_PAGE)
    return { ok: false, problem: 'light', message: `Only ${plural(page.words, 'word')}. That looks like a chapter opening, a title page or an illustration. Try a full page of text.`, override: true };
  const usual = median(accepted);
  if (usual && page.words < usual * 0.6)
    return { ok: false, problem: 'light', message: `${plural(page.words, 'word')}, well under your other pages (about ${count(Math.round(usual))}). Is it a short page? Try a full page of text.`, override: true };
  return { ok: true };
}

export function median(ns: number[]): number | null {
  if (!ns.length) return null;
  const s = [...ns].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export const MAX_SAMPLES = 10;
const isSample = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5000;

/** The median, not the mean, so one odd page can't skew the book. */
export function estimate(samples: number[], at: string): WordsScan | null {
  const good = samples.filter(isSample).slice(0, MAX_SAMPLES);
  if (!good.length) return null;
  return { per_page: Math.round(median(good)!), samples: good, at };
}

/** A stored scan, checked. The estimate is always recomputed from the samples. */
export function cleanWords(v: any): WordsScan | undefined {
  if (!v || typeof v !== 'object' || !Array.isArray(v.samples) || !v.samples.length || !v.samples.every(isSample) || !isDay(v.at)) return undefined;
  return estimate(v.samples, v.at) ?? undefined;
}

export const scanText = (s: WordsScan) => `~${count(s.per_page)} words a page, from ${plural(s.samples.length, 'page')}`;
