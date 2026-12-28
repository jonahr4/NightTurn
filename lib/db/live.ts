// The timer in progress, written to disk on every change.
import type { Live } from '../timer';
import { preview } from '../timer';
import { one, run, transaction, type Db } from './driver';
import { logSession } from './write';

type Row = { session_id: string; book_id: string; start_page: number; lap_pages: number; lap_percent: number | null; started_at: number; running_since: number | null; accum_ms: number; splits: string; par: number | null; saved_at: number };

export function readLive(db: Db): Live | null {
  const r = one<Row>(db, 'SELECT * FROM live_session WHERE id = 1');
  if (!r) return null;
  let splits: Live['splits'] = [];
  try {
    splits = JSON.parse(r.splits);
  } catch {
    /* keep the clock even if the splits are unreadable */
  }
  return {
    sessionId: r.session_id,
    bookId: r.book_id,
    startPage: r.start_page,
    lapPages: r.lap_pages,
    lapPercent: r.lap_percent,
    startedAt: r.started_at,
    runningSince: r.running_since,
    accumMs: r.accum_ms,
    splits,
    par: r.par,
    savedAt: r.saved_at,
  };
}

export function saveLive(db: Db, l: Live) {
  run(
    db,
    `INSERT OR REPLACE INTO live_session (id, session_id, book_id, start_page, lap_pages, lap_percent, started_at, running_since, accum_ms, splits, par, saved_at)
     VALUES (1,?,?,?,?,?,?,?,?,?,?,?)`,
    [l.sessionId, l.bookId, l.startPage, l.lapPages, l.lapPercent, l.startedAt, l.runningSince, Math.round(l.accumMs), JSON.stringify(l.splits), l.par, l.savedAt],
  );
}

export function discardLive(db: Db) {
  transaction(db, () => {
    const live = readLive(db);
    if (!live) return;
    run(db, 'UPDATE notes SET session_id = NULL WHERE session_id = ?', [live.sessionId]);
    run(db, 'DELETE FROM live_session');
  });
}

/** Log the running timer as a session and clear it, together or not at all. */
export function finishLive(db: Db, endPage: number, secondsOverride: number | null, now: number): string {
  return transaction(db, () => {
    const live = readLive(db);
    if (!live) throw new Error('There is no timer running.');
    const built = preview(live, endPage, now);
    const seconds = secondsOverride ?? built.seconds;
    logSession(db, {
      id: live.sessionId,
      book_id: live.bookId,
      at: new Date(now).toISOString(),
      start_page: live.startPage,
      end_page: endPage,
      seconds,
      splits: seconds === built.seconds ? built.splits : null,
    });
    run(db, 'DELETE FROM live_session');
    return live.sessionId;
  });
}
