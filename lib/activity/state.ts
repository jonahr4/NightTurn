// What the Live Activity shows, worked out from the same live session the Timer screen reads.
// Pure: the clock itself is never sent. iOS counts up from `startedAt` on its own, so an
// update is only needed when something other than the passing of time changes.
import { clock } from '../format';
import { lapWords } from '../laps';
import * as T from '../timer';

/** The app's colours, for whichever theme is chosen. */
export type ActivityColors = { bg: string; raised: string; ink: string; dim: string; accent: string; onAccent: string; good: string; bad: string };

/** JSON only: this crosses to the widget process as a string. */
export type ActivityProps = {
  title: string;
  /** "Lap 3", or "End of book". */
  lap: string;
  /** "pages 120 to 130", "75% to 78%", or '' at the end of the book. */
  pages: string;
  running: boolean;
  /** When the lap would have begun had it never paused (ms). Its clock counts up from here. */
  startedAt: number;
  /** The lap's clock as text, for while it is paused. */
  held: string;
  /** The lap time to beat, in seconds and as text. Null without a pace or at the end of the book. */
  budget: number | null;
  budgetText: string;
  /** Past the budget already, when this was sent. */
  behind: boolean;
  /** Paused: how far under or over the budget, as text. */
  gap: string;
  /** Paused: how much of the budget is used, 0 to 1. */
  done: number;
  /** What stands in for the pace line when there is no budget. */
  note: string;
  /** "at page 130", "at 78%", or '' when there is no lap to record. */
  lapAt: string;
  /** iOS 17 is the first with buttons in a Live Activity. */
  buttons: boolean;
  /** The app's theme on the Lock Screen; the Dynamic Island is always black. */
  colors: ActivityColors;
  island: ActivityColors;
};

export type ActivityView = {
  sessionId: string;
  props: ActivityProps;
  /** When this lap passes the time to beat (ms). iOS redraws then, without the app. */
  behindAt: number | null;
};

export function activityView(
  live: T.Live,
  book: { title: string; total_pages: number } | undefined,
  look: Pick<ActivityProps, 'buttons' | 'colors' | 'island'>,
  now: number,
): ActivityView {
  const total = book?.total_pages ?? 0;
  const target = T.lapTarget(live, total);
  // In pages or percent, as the Timer says it.
  const words = lapWords(live, total);
  const running = !!live.runningSince;
  const ms = T.lapMs(live, now);
  const budget = live.par && target ? live.par * target : null;
  const behind = !!budget && ms / 1000 > budget;
  // Fixed while the lap runs, so the same lap always gives the same props.
  const startedAt = running ? live.runningSince! - live.accumMs : 0;
  return {
    sessionId: live.sessionId,
    behindAt: running && budget && !behind ? Math.ceil(startedAt + budget * 1000) : null,
    props: {
      title: book?.title ?? 'Reading',
      lap: target ? `Lap ${live.splits.length + 1}` : 'End of book',
      pages: target ? words.range : '',
      running,
      startedAt,
      held: running ? '' : clock(ms / 1000),
      budget,
      budgetText: budget ? clock(budget) : '',
      behind,
      gap: running || !budget ? '' : clock(behind ? ms / 1000 - budget : Math.floor(budget) - Math.floor(ms / 1000)),
      done: running || !budget ? 0 : Math.min(1, ms / 1000 / budget),
      note: target ? 'No pace on record yet. This lap sets it.' : 'You reached the last page. Open the app to log it.',
      lapAt: running && target ? `at ${words.goal}` : '',
      ...look,
    },
  };
}
