// Writing a note during a session is not reading time: the timer holds while the note
// sheet is open and picks up again when it closes, but only if it was running before.
import { describe, expect, test } from '@jest/globals';
import * as T from '../lib/timer';

const MIN = 60_000;
const start = () => T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 100, lapPages: 10, par: 60 }, 0);

describe('holdForNote / releaseAfterNote', () => {
  test('happy path: the minutes spent writing do not count toward the lap', () => {
    const { live, held } = T.holdForNote(start(), 2 * MIN);
    expect(held).toBe(true);
    expect(live.runningSince).toBeNull();
    const back = T.releaseAfterNote(live, held, 7 * MIN);
    expect(back.runningSince).toBe(7 * MIN);
    expect(T.lapMs(back, 8 * MIN)).toBe(3 * MIN);
  });

  test('a timer already paused stays paused after the note', () => {
    const paused = T.pause(start(), MIN);
    const { live, held } = T.holdForNote(paused, 2 * MIN);
    expect(held).toBe(false);
    expect(T.releaseAfterNote(live, held, 5 * MIN).runningSince).toBeNull();
  });

  test('if the reader resumed by hand while the sheet was open, nothing changes', () => {
    const { live, held } = T.holdForNote(start(), 2 * MIN);
    const resumed = T.resume(live, 3 * MIN);
    expect(T.releaseAfterNote(resumed, held, 5 * MIN)).toBe(resumed);
  });

  test('finished laps and the lap size are untouched', () => {
    const l = { ...start(), splits: [{ pages: 10, ms: 9 * MIN }] };
    const { live, held } = T.holdForNote(l, 12 * MIN);
    const back = T.releaseAfterNote(live, held, 20 * MIN);
    expect(back.splits).toEqual(l.splits);
    expect(back.lapPages).toBe(10);
    expect(T.lapMs(back, 20 * MIN)).toBe(12 * MIN);
  });

  test('saves the moment it held and released, for recovery after a crash', () => {
    const { live, held } = T.holdForNote(start(), 2 * MIN);
    expect(live.savedAt).toBe(2 * MIN);
    expect(T.releaseAfterNote(live, held, 4 * MIN).savedAt).toBe(4 * MIN);
  });

  test('a clock that went backwards never makes negative time', () => {
    const { live, held } = T.holdForNote(start(), 2 * MIN);
    const back = T.releaseAfterNote(live, held, MIN);
    expect(T.lapMs(back, MIN)).toBe(2 * MIN);
  });
});
