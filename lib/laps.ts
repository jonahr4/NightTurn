// Laps by percent, for a Kindle, which shows how far along you are but not the page. The timer
// still counts and records whole pages: a percent only sets how many pages a lap is, and how a
// place in the book is written.
import { parsePage } from './format';
import { currentPage, inPercent, lapSize, lapTarget, type Live } from './timer';

/** A place as a percent, rounded. Only the last page is 100%. */
export function percentAt(page: number, total: number, digits = 0): string {
  const step = 10 ** digits;
  const n = Math.round((page / total) * 100 * step) / step;
  return String(page < total ? Math.min(n, Math.round((100 - 1 / step) * step) / step) : 100);
}

/** Both ends of a stretch of pages in percent. Whole numbers, as a Kindle shows, unless both ends would read the same. */
export function percentSpan(from: number, to: number, total: number): { from: string; to: string } {
  let span = { from: '', to: '' };
  for (let digits = 0; digits <= 2; digits++) {
    span = { from: percentAt(from, total, digits), to: percentAt(to, total, digits) };
    if (span.from !== span.to) break;
  }
  return span;
}

export const spanWords = (from: number, to: number, total: number) => {
  const s = percentSpan(from, to, total);
  return `${s.from}% to ${s.to}%`;
};

/** What the timer says about the lap now running. */
export function lapWords(l: Live, total: number) {
  const page = currentPage(l);
  const target = lapTarget(l, total);
  if (!inPercent(l, total)) return { range: `pages ${page} to ${page + target}`, goal: `page ${page + target}`, size: `${target} pages this lap` };
  return {
    range: spanWords(page, page + target, total),
    goal: `${percentSpan(page, page + target, total).to}%`,
    size: target < lapSize(l, total) ? 'To the end of the book' : `${l.lapPercent}% this lap`,
  };
}

/** What a recorded lap covered, in the terms it was read in: "10 pages", or "75% to 78%". */
export function splitWords(l: Live, index: number, total: number): string {
  const s = l.splits[index];
  if (!s) return '';
  if (!s.percent || !total) return `${s.pages} pages`;
  const from = l.splits.slice(0, index).reduce((n, x) => n + x.pages, l.startPage);
  return spanWords(from, from + s.pages, total);
}

/** The fewest decimals that still lead back to this exact page. */
function exactPercent(page: number, total: number): string {
  for (let digits = 0; digits < 3; digits++) {
    const text = percentAt(page, total, digits);
    if (parsePage(text, 'percent', total) === page) return text;
  }
  return percentAt(page, total, 3);
}

export type PercentPick = { page: number; label: string; text: string };

/**
 * The stop screen's quick picks in percent. Whole numbers, matching the timer. Where two would read
 * the same, the end of the lap keeps the whole number, then where the last lap ended, and the other
 * is written exactly.
 */
export function percentPicks(picks: { page: number; label: string }[], total: number): PercentPick[] {
  const whole = picks.map((p) => percentAt(p.page, total));
  const owner = (w: string) => (whole[whole.length - 1] === w ? whole.length - 1 : whole.indexOf(w));
  return picks.map((p, i) => ({ ...p, text: owner(whole[i]) === i ? whole[i] : exactPercent(p.page, total) }));
}

/**
 * The page a typed percent means. A whole percent covers several pages, so one that matches a
 * pick means that pick's page. Otherwise stopping at the 78% your last lap ended on could land a
 * page short of it, and a session shorter than its laps loses them.
 */
export function pageOfPercent(typed: string, picks: PercentPick[], total: number): number | null {
  const page = parsePage(typed, 'percent', total);
  if (page === null) return null;
  const n = Number(typed.trim().replace(',', '.').replace(/%$/, ''));
  return picks.find((p) => Number(p.text) === n)?.page ?? page;
}
