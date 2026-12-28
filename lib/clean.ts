// Validation and normalisation shared by every way data gets in.
import { isDay } from './dates';
import type { BookHistory, BookMeta, Series, Split } from './types';

export function need(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
export const isInt = (n: unknown, min = 0, max = 100000): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
export const text = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const uid = (prefix: string) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const list = (v: unknown, n: number, max: number) => (Array.isArray(v) ? v.map((x) => text(x, max)).filter(Boolean).slice(0, n) : []);
export const olKey = (v: unknown, letter: 'W' | 'M' | 'A' | 'L') => (typeof v === 'string' && new RegExp(`^OL\\d+${letter}$`).test(v) ? v : '');
/** A work or edition key: Open Library's, or 'gb_<volume id>' for a printing only Google Books lists. */
export const bookRef = (v: unknown, letter: 'W' | 'M') => olKey(v, letter) || (typeof v === 'string' && /^gb_[\w-]{4,24}$/.test(v) ? v : '');

/** Pre-app history is the reader's own record, so it is kept as given, never reshaped. */
export function cleanHistory(h: unknown): BookHistory | undefined {
  if (!h || typeof h !== 'object' || Array.isArray(h)) return undefined;
  let copy: unknown;
  try {
    copy = JSON.parse(JSON.stringify(h));
  } catch {
    return undefined;
  }
  return copy && typeof copy === 'object' && Object.keys(copy).length ? (copy as BookHistory) : undefined;
}

/** Catalogue facts about a book, reduced to known fields of sane size, plus its history. */
export function cleanMeta(m: any): BookMeta | undefined {
  if (!m || typeof m !== 'object') return undefined;
  const out: Record<string, unknown> = {};
  const put = (k: string, v: unknown) => {
    if (v && (!Array.isArray(v) || v.length)) out[k] = v;
  };
  put('history', cleanHistory(m.history));
  put('work', bookRef(m.work, 'W'));
  put('edition', bookRef(m.edition, 'M'));
  put('isbn', /^(\d{9}[\dX]|\d{13})$/.test(m.isbn || '') ? m.isbn : '');
  put('year', isInt(m.year, 1, 3000) ? m.year : 0);
  put('publisher', text(m.publisher, 120));
  put('description', text(m.description, 4000));
  put('subjects', list(m.subjects, 24, 80));
  put('author_keys', list(m.author_keys, 6, 20).filter((k) => olKey(k, 'A')));
  put('rating', m.rating > 0 && m.rating <= 5 ? round2(m.rating) : 0);
  put('ratings_count', isInt(m.ratings_count, 1, 1e8) ? m.ratings_count : 0);
  put('rating_source', m.rating_source === 'Open Library' || m.rating_source === 'Google Books' ? m.rating_source : '');
  put('series_key', olKey(m.series_key, 'L'));
  put('pages_estimated', m.pages_estimated === true);
  put('checked', isDay(m.checked) ? m.checked : '');
  put('cover_chosen', m.cover_chosen === true);
  put('starred', m.starred === true);
  return Object.keys(out).length ? (out as BookMeta) : undefined;
}

export function cleanSeries(s: any): Series | undefined {
  const name = text(s?.name, 120);
  if (!name) return undefined;
  const position = Number(s.position);
  return { name, position: Number.isFinite(position) && position > 0 && position < 1000 ? position : null };
}

/**
 * Stored covers are '', 'ol:<id>', 'gb:<ISBN-13>' (Google's cover of that printing), 'gv:<Google volume id>',
 * 'ap:<Apple artwork path>' or 'file:<name>'. Also accepts the web app's /covers/ paths.
 */
export function cleanCover(v: unknown): string {
  if (typeof v !== 'string' || !v) return '';
  if (/^ol:\d{1,12}$/.test(v) || /^gb:97[89]\d{10}$/.test(v) || /^gv:[\w-]{4,24}$/.test(v) || /^file:[\w-]+\.(jpg|jpeg|png|webp)$/.test(v)) return v;
  if (/^ap:[\w./-]{8,240}\.(jpg|jpeg|png)$/.test(v) && !v.includes('..')) return v;
  const web = /^\/covers\/ol-(\d{1,12})\.(jpg|png|webp)$/.exec(v);
  return web ? `ol:${web[1]}` : '';
}

export function checkRange(totalPages: number, start: unknown, end: unknown): asserts start is number {
  need(isInt(start) && isInt(end), 'Pages must be whole numbers.');
  need((end as number) > (start as number), 'The stopping page must be after the starting page.');
  need(!totalPages || (end as number) <= totalPages, `This book ends at page ${totalPages}.`);
}

export function checkSeconds(seconds: number | null) {
  need(seconds === null || (Number.isFinite(seconds) && seconds > 0 && seconds <= 86400), 'Time must be between 1 second and 24 hours.');
}

/** Lap splits are kept only if they agree with the session they belong to. */
export function cleanSplits(splits: unknown, pages: number, seconds: number | null): Split[] | null {
  if (!Array.isArray(splits) || !splits.length || seconds === null) return null;
  const clean = splits.map((s: any) => ({ pages: s.pages as number, seconds: s.seconds as number }));
  if (!clean.every((s) => isInt(s.pages, 1) && Number.isFinite(s.seconds) && s.seconds > 0)) return null;
  const p = clean.reduce((n, s) => n + s.pages, 0);
  const t = clean.reduce((n, s) => n + s.seconds, 0);
  return p === pages && Math.abs(t - seconds) <= clean.length + 1 ? clean : null;
}
