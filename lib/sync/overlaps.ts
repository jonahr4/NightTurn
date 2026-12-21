// Two devices that read the same pages without hearing from each other leave two sessions
// over one stretch of a book. They are flagged for the reader, never silently merged.
import type { Session } from '../types';

export type Overlap = { book_id: string; a: Session; b: Session; pages: number };

export function overlaps(sessions: Session[]): Overlap[] {
  const out: Overlap[] = [];
  const byBook = new Map<string, Session[]>();
  for (const s of sessions) if (s.start_page != null && s.end_page != null) byBook.set(s.book_id, [...(byBook.get(s.book_id) ?? []), s]);
  for (const [book_id, list] of byBook) {
    const sorted = [...list].sort((x, y) => x.start_page! - y.start_page! || x.id.localeCompare(y.id));
    for (let i = 0; i < sorted.length; i++)
      for (let j = i + 1; j < sorted.length && sorted[j].start_page! < sorted[i].end_page!; j++) {
        const pages = Math.min(sorted[i].end_page!, sorted[j].end_page!) - sorted[j].start_page!;
        if (pages > 0) out.push({ book_id, a: sorted[i], b: sorted[j], pages });
      }
  }
  return out;
}

/** The same for a pair whichever order its sessions come in. */
export const overlapKey = (o: Overlap) => [o.a.id, o.b.id].sort().join('|');

/** Overlaps the reader has not already looked at and kept as both. */
export function openOverlaps(sessions: Session[], kept: string[] | undefined): Overlap[] {
  const ok = new Set(kept ?? []);
  return overlaps(sessions).filter((o) => !ok.has(overlapKey(o)));
}
