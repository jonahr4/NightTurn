// Reads the whole library. One reader's data is small enough that every screen can
// work from one consistent snapshot, re-read after each write.
import { cleanMeta, round2 } from '../clean';
import { cleanGoals, DEFAULT_SETTINGS, FONT_NAMES, isYear, LAP_MAX, LAP_MIN, LAP_PERCENTS, type Book, type Library, type Note, type Session, type Settings, type Split } from '../types';
import type { Db } from './driver';
import { DEFAULT_LOOK, isLook } from '../../theme/custom';
import { CLOCK_FACES } from '../clockFace';

type BookRow = Omit<Book, 'series' | 'meta'> & { series_name: string | null; series_position: number | null; meta: string | null };

const parse = <T>(s: string | null | undefined, fallback: T): T => {
  try {
    return s ? (JSON.parse(s) as T) : fallback;
  } catch {
    return fallback;
  }
};

export function toBook({ series_name, series_position, meta, ...row }: BookRow): Book {
  const book: Book = { ...row };
  if (series_name) book.series = { name: series_name, position: series_position };
  const m = cleanMeta(parse(meta, null));
  if (m) book.meta = m;
  return book;
}

export function readSettings(db: Db): Settings {
  const rows = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM settings', []);
  const map = Object.fromEntries(rows.map((r) => [r.key, parse<any>(r.value, undefined)]));
  const out: Settings = {
    lap_pages: Number.isInteger(map.lap_pages) && map.lap_pages >= LAP_MIN && map.lap_pages <= LAP_MAX ? map.lap_pages : DEFAULT_SETTINGS.lap_pages,
    goals: cleanGoals(map.goals),
    theme: map.theme ?? DEFAULT_SETTINGS.theme,
  };
  if (Array.isArray(map.outliers_ok) && map.outliers_ok.every((k: unknown) => typeof k === 'string')) out.outliers_ok = map.outliers_ok;
  if (Array.isArray(map.overlaps_ok) && map.overlaps_ok.every((k: unknown) => typeof k === 'string')) out.overlaps_ok = map.overlaps_ok;
  if (isYear(map.goal_asked)) out.goal_asked = map.goal_asked;
  if (map.lap_unit === 'page' || map.lap_unit === 'percent') out.lap_unit = map.lap_unit;
  if (LAP_PERCENTS.includes(map.lap_percent)) out.lap_percent = map.lap_percent;
  if (map.benchmark) out.benchmark = map.benchmark;
  if (FONT_NAMES.includes(map.font)) out.font = map.font;
  if (CLOCK_FACES.includes(map.clock_face)) out.clock_face = map.clock_face;
  if (typeof map.awake === 'boolean') out.awake = map.awake;
  if (typeof map.live_activity === 'boolean') out.live_activity = map.live_activity;
  if (isLook(map.custom)) out.custom = map.custom;
  if (out.theme === 'custom' && !out.custom) out.custom = { ...DEFAULT_LOOK };
  if (map.backup && typeof map.backup === 'object') out.backup = { last: String(map.backup.last || ''), snoozed: String(map.backup.snoozed || '') };
  if (map.welcomed === true) out.welcomed = true;
  return out;
}

export function readLibrary(db: Db): Library {
  const books = db.getAllSync<BookRow>('SELECT * FROM books ORDER BY added, rowid', []).map(toBook);
  const splits = new Map<string, Split[]>();
  for (const l of db.getAllSync<{ session_id: string; pages: number; seconds: number }>('SELECT session_id, pages, seconds FROM laps ORDER BY session_id, idx', [])) {
    const mine = splits.get(l.session_id) ?? [];
    mine.push({ pages: l.pages, seconds: l.seconds });
    splits.set(l.session_id, mine);
  }
  const sessions = db.getAllSync<Omit<Session, 'pace' | 'splits'>>('SELECT * FROM sessions ORDER BY at, id', []).map((r) => {
    const s: Session = { ...r, pace: r.seconds === null ? null : round2(r.seconds / r.pages) };
    const mine = splits.get(r.id);
    if (mine) s.splits = mine;
    return s;
  });
  const notes = db.getAllSync<Note & { session_id: string | null }>('SELECT * FROM notes ORDER BY at, id', []).map(({ session_id, ...n }) => (session_id ? { ...n, session_id } : n) as Note);
  const hidden = db.getAllSync<{ work: string }>('SELECT work FROM hidden', []).map((r) => r.work);
  return { books, sessions, notes, hidden, settings: readSettings(db) };
}
