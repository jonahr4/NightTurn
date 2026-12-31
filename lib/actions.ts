// Timer actions: change the data, save it, then give feedback.
import { AccessibilityInfo } from 'react-native';
import { uid } from './clean';
import { discardLive, finishLive, saveLive } from './db/live';
import { moveBook, setLapChoice, updateBook } from './db/write';
import { clock } from './format';
import { haptic } from './haptics';
import { act, database, setLive, useStore } from './store';
import { averagePace } from './stats';
import * as T from './timer';
import type { LapUnit } from './types';

export function startTimer(bookId: string, startPage: number, lapPages: number, totalPages: number, laps?: { unit: LapUnit; percent: number }) {
  act((db) => {
    const lib = useStore.getState().lib;
    const book = lib.books.find((b) => b.id === bookId)!;
    if (totalPages !== book.total_pages || (book.meta?.pages_estimated && totalPages)) updateBook(db, bookId, { total_pages: totalPages, confirm_pages: true });
    if (book.shelf !== 'current') moveBook(db, bookId, 'current');
    if (laps) setLapChoice(db, laps.unit, laps.percent);
    // Percent laps need a page count. Without one this sitting laps in pages, and the choice is kept for the next book.
    const lapPercent = laps?.unit === 'percent' && totalPages ? laps.percent : null;
    // The pace to beat is fixed for the whole sitting.
    saveLive(db, T.startLive({ sessionId: uid('s'), bookId, startPage, lapPages, lapPercent, par: averagePace(lib.sessions) }, Date.now()));
  });
  useStore.setState({ verdict: null, recovered: false });
  haptic.tap();
}

const change = (f: (l: T.Live, now: number) => T.Live, now = Date.now()) => {
  const live = useStore.getState().live;
  if (live) setLive(f(live, now));
};

// The `At` forms take the moment of the tap: one made on the Live Activity can reach the app late.
export const pauseAt = (now: number) => {
  change(T.pause, now);
  haptic.tap();
};
export const resumeAt = (now: number) => {
  change(T.resume, now);
  haptic.tap();
};
export const pauseTimer = () => pauseAt(Date.now());
export const resumeTimer = () => resumeAt(Date.now());
export const undoLap = () => {
  change(T.undoLap);
  useStore.setState({ verdict: null });
  haptic.tap();
};
export const restartLap = () => {
  change(T.restartLap);
  useStore.setState({ verdict: null });
};

/** The clock's -15s and +15s buttons. */
export const nudgeLap = (ms: number) => {
  change((l, now) => T.nudgeLap(l, ms, now));
  haptic.tap();
};

/** Pause for a note. Returns whether it was running, to hand to resumeAfterNote. */
export function pauseForNote(): boolean {
  const live = useStore.getState().live;
  if (!live) return false;
  const { live: next, held } = T.holdForNote(live, Date.now());
  if (held) setLive(next);
  return held;
}

export function resumeAfterNote(held: boolean) {
  const live = useStore.getState().live;
  if (live) setLive(T.releaseAfterNote(live, held, Date.now()));
}

/** Lap size for this sitting only. The default lives in Settings, Reading. */
export function changeLapSize(n: number) {
  change((l, now) => ({ ...l, lapPages: n, savedAt: now }));
}

/** Switch this sitting between percent laps and page laps (null), from the next lap on. The next timer starts the same way. */
export function changeLapPercent(percent: number | null) {
  act((db) => setLapChoice(db, percent === null ? 'page' : 'percent', percent));
  change((l, now) => ({ ...l, lapPercent: percent, savedAt: now }));
}

export const verdictWords = (delta: number | null) => (delta == null ? 'Logged' : Math.abs(delta) < 1 ? 'Dead even' : `${clock(Math.abs(delta))} ${delta < 0 ? 'faster' : 'slower'}`);

export const recordLap = () => lapAt(Date.now());

export function lapAt(now: number) {
  const { live, lib } = useStore.getState();
  if (!live) return;
  const book = lib.books.find((b) => b.id === live.bookId);
  const result = T.lap(live, book?.total_pages ?? 0, lib.sessions, now);
  if (!result) return;
  setLive(result.live);
  useStore.setState({ verdict: result.verdict });
  if (result.verdict.record) haptic.record();
  else haptic.lap();
  const v = result.verdict;
  AccessibilityInfo.announceForAccessibility(`Lap ${v.n}, ${clock(v.seconds)}. ${verdictWords(v.delta)}.${v.record ? ' Your fastest 10 pages ever.' : ''}`);
}

/** Log the session. Returns where to go next. */
export function stopTimer(endPage: number, secondsOverride: number | null, now: number) {
  const { lib, live } = useStore.getState();
  const wasRead = lib.books.find((b) => b.id === live?.bookId)?.shelf === 'read';
  const sessionId = act((db) => finishLive(db, endPage, secondsOverride, now));
  useStore.setState({ before: lib, verdict: null, recovered: false });
  haptic.record();
  const book = useStore.getState().lib.books.find((b) => b.id === live!.bookId)!;
  return { sessionId, bookId: book.id, finished: book.shelf === 'read' && !wasRead };
}

export function discardTimer() {
  discardLive(database());
  act(() => {});
  useStore.setState({ verdict: null, recovered: false });
}
