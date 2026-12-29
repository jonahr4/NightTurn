// Editing a recorded session. What is typed is held as a draft until Save, so Cancel has nothing to
// undo. When a session has laps they are the record: its pages and time are always their sum, so a
// correction can never leave the two disagreeing (the database drops laps that do not add up).
import { uid } from './clean';
import { clock, parseClock, parsePage } from './format';
import type { Note, NoteKind, Session, Split } from './types';

type PageText = { text: string; unit: 'page' | 'percent' };
/** `was` is the recorded time in full: the box shows whole seconds, laps are kept finer than that. */
export type LapDraft = { key: string; pages: string; time: string; was: number | null };
export type SessionDraft = { from: PageText; to: PageText; seconds: number | null; laps: LapDraft[] };

const pageText = (page: number | null): PageText => ({ text: page == null ? '' : String(page), unit: 'page' });

export const draftOf = (s: Session): SessionDraft => ({
  from: pageText(s.start_page),
  to: pageText(s.end_page),
  seconds: s.seconds,
  laps: (s.splits ?? []).map((x, i) => ({ key: `lap-${i}`, pages: String(x.pages), time: clock(x.seconds), was: x.seconds })),
});

const lapPages = (l: LapDraft) => (/^\d{1,5}$/.test(l.pages.trim()) && Number(l.pages) > 0 ? Number(l.pages) : null);
const lapSeconds = (l: LapDraft) => (l.was !== null && l.time === clock(l.was) ? l.was : parseClock(l.time) || null);

const lapTime = (s: Session, laps: Split[]) => {
  const before = s.splits ?? [];
  // Times left alone keep the session's own total, which can differ from the laps' by rounding.
  if (before.length === laps.length && laps.every((x, i) => x.seconds === before[i].seconds)) return s.seconds;
  return Math.max(1, Math.round(laps.reduce((n, x) => n + x.seconds, 0)));
};

/** The figures as typed so far; null where something is not readable yet. */
export function draftFigures(d: SessionDraft, s: Session, total: number): { pages: number | null; seconds: number | null } {
  if (d.laps.length) {
    const pages = d.laps.map(lapPages);
    const seconds = d.laps.map(lapSeconds);
    return {
      pages: pages.includes(null) ? null : pages.reduce<number>((n, p) => n + p!, 0),
      seconds: seconds.includes(null) ? null : lapTime(s, seconds.map((x) => ({ pages: 1, seconds: x! }))),
    };
  }
  const from = parsePage(d.from.text, d.from.unit, total);
  const to = parsePage(d.to.text, d.to.unit, total);
  // An imported session can have a page count and no page numbers.
  if (!d.from.text && !d.to.text && s.start_page == null) return { pages: s.pages, seconds: d.seconds };
  return { pages: from === null || to === null || to <= from ? null : to - from, seconds: d.seconds };
}

/** One more lap. The first one stands for the whole session, so adding it changes no total. */
export function addLap(d: SessionDraft, s: Session, total: number): SessionDraft {
  const now = draftFigures(d, s, total);
  const first = !d.laps.length;
  const lap: LapDraft = { key: uid('lap'), pages: first && now.pages ? String(now.pages) : '', time: first && now.seconds ? clock(now.seconds) : '', was: first ? now.seconds : null };
  return { ...d, laps: [...d.laps, lap] };
}

/** Without a lap. Taking away the only one leaves the session its pages and time. */
export function removeLap(d: SessionDraft, key: string, s: Session, total: number): SessionDraft {
  const laps = d.laps.filter((l) => l.key !== key);
  if (laps.length) return { ...d, laps };
  const now = draftFigures(d, s, total);
  const from = parsePage(d.from.text, d.from.unit, total);
  return { ...d, laps, to: from !== null && now.pages ? pageText(from + now.pages) : d.to, seconds: now.seconds ?? d.seconds };
}

/** The last page, going by the laps. Null when the start or a lap is not readable yet. */
export function draftEnd(d: SessionDraft, s: Session, total: number): number | null {
  const from = parsePage(d.from.text, d.from.unit, total);
  const { pages } = draftFigures(d, s, total);
  return from === null || pages === null ? null : from + pages;
}

export type SessionPatch = { start_page: number; end_page: number; seconds: number | null; splits: Split[] };

/** What to save, or null when nothing about the session changed. Throws, in words, on what cannot be read. */
export function readDraft(d: SessionDraft, s: Session, total: number): SessionPatch | null {
  if (JSON.stringify(d) === JSON.stringify(draftOf(s))) return null;
  const page = (v: PageText, label: string) => {
    const n = parsePage(v.text, v.unit, total);
    if (n === null) throw new Error(total ? `${label}: enter a page from 0 to ${total}, or a percent.` : `${label}: enter a page number.`);
    return n;
  };
  const start_page = page(d.from, 'From');
  if (!d.laps.length) return { start_page, end_page: page(d.to, 'To'), seconds: d.seconds, splits: [] };
  const splits = d.laps.map((l, i) => {
    const pages = lapPages(l);
    const seconds = lapSeconds(l);
    if (pages === null) throw new Error(`Lap ${i + 1}: enter how many pages, 1 or more.`);
    if (seconds === null) throw new Error(`Lap ${i + 1}: enter a time like 8:30.`);
    return { pages, seconds };
  });
  return { start_page, end_page: start_page + splits.reduce((n, x) => n + x.pages, 0), seconds: lapTime(s, splits), splits };
}

export type NoteDraft = { id: string; fresh: boolean; kind: NoteKind; text: string; page: string };

export const noteDraftOf = (n: Note): NoteDraft => ({ id: n.id, fresh: false, kind: n.kind, text: n.text, page: n.page === null ? '' : String(n.page) });
export const newNote = (page: number | null): NoteDraft => ({ id: uid('n'), fresh: true, kind: 'note', text: '', page: page === null ? '' : String(page) });

/** Which notes to add, change and delete. A new one left empty is not a note. */
export function noteChanges(before: Note[], now: NoteDraft[]) {
  return {
    add: now.filter((n) => n.fresh && n.text.trim()),
    edit: now.filter((n) => {
      const was = before.find((b) => b.id === n.id);
      return !n.fresh && was && JSON.stringify(noteDraftOf(was)) !== JSON.stringify(n);
    }),
    remove: before.filter((b) => !now.some((n) => n.id === b.id)).map((b) => b.id),
  };
}
