// The buttons on the Live Activity. Each is a tap that already happened, so it counts from
// when it was tapped, however late the app gets to hear of it.
import { lapAt, pauseAt, resumeAt } from '../actions';
import { useStore } from '../store';

export type Tap = { target: string; timestamp: number };

const DO: Record<string, (at: number) => void> = { pause: pauseAt, resume: resumeAt, lap: lapAt };

export function applyTaps(taps: Tap[]) {
  for (const tap of [...taps].sort((a, b) => a.timestamp - b.timestamp)) {
    const live = useStore.getState().live;
    // No session, or a tap left over from one before it.
    if (!live || tap.timestamp < live.startedAt) continue;
    // Never before the clock last started: that would be time from another lap.
    DO[tap.target]?.(Math.min(Date.now(), Math.max(tap.timestamp, live.runningSince ?? 0)));
  }
}
