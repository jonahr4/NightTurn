// The Habit view's highlights, and paging its six-month chart back through time.
import { addDays, monthName, shortDate, weekStart } from './dates';
import { plural } from './format';
import { firstDay, monthly, shiftMonth } from './trends';
import type { Session } from './types';

export type Lens = 'pages' | 'nights';

const monthIndex = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;

/** Six months ending `page` pages (of six) before this month. */
export function monthsPage(sessions: Session[], today: string, page: number) {
  const end = shiftMonth(today.slice(0, 7), -6 * page);
  // Ask for the window as if its last month were "now"; then mark the real current month.
  return monthly(sessions, `${end}-01`, 6).map((m) => ({ ...m, current: m.key === today.slice(0, 7) }));
}

/** How many pages back the chart goes: to January of the year reading began, or its first month. */
export function earliestPage(first: string, today: string) {
  if (!first) return 0;
  const from = Math.min(monthIndex(first.slice(0, 7)), monthIndex(`${first.slice(0, 4)}-01`));
  return Math.max(0, Math.ceil((monthIndex(today.slice(0, 7)) - from - 5) / 6));
}

/** Up to three true things worth noticing, for the chosen lens. */
export function habitHighlights(sessions: Session[], today: string, lens: Lens): string[] {
  const first = firstDay(sessions);
  if (!first) return [];
  const out: string[] = [];
  const word = lens === 'pages' ? 'page' : 'night';

  const span = monthIndex(today.slice(0, 7)) - monthIndex(first.slice(0, 7)) + 1;
  const months = monthly(sessions, today, Math.max(1, span)).filter((m) => m.tracked && m[lens] > 0);
  if (months.length >= 2) {
    // A tie goes to the more recent month.
    const best = months.reduce((a, b) => (b[lens] >= a[lens] ? b : a));
    out.push(best.current ? `${monthName(`${best.key}-01`)} is your best month yet: ${plural(best[lens], word)}.` : `Your best month: ${monthName(`${best.key}-01`)}, ${plural(best[lens], word)}.`);
  }

  const nights = new Map<string, number>();
  for (const s of sessions) nights.set(s.date, (nights.get(s.date) ?? 0) + s.pages);

  if (lens === 'nights') {
    const weeks = new Map<string, number>();
    for (const d of nights.keys()) weeks.set(weekStart(d), (weeks.get(weekStart(d)) ?? 0) + 1);
    if (weeks.size >= 2 || [...weeks.values()].some((n) => n >= 3)) {
      const [start, n] = [...weeks.entries()].reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] > a[0]) ? b : a));
      out.push(`Best week: ${shortDate(start)} to ${shortDate(addDays(start, 6))}, ${plural(n, 'night')}.`);
    }
  }

  if (nights.size >= 2) {
    const [day, pages] = [...nights.entries()].reduce((a, b) => (b[1] > a[1] ? b : a));
    out.push(`Most in one night: ${plural(pages, 'page')}, ${shortDate(day)}.`);
  }
  return out.slice(0, 3);
}
