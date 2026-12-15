// The Habit view's highlights, and paging its six-month chart back through time.
import { addDays, daysBetween, monthName, shortDate, weekStart } from './dates';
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

export type Highlight = { kicker: string; value: string; detail: string; text: string };

/** Up to three true things worth noticing, for the chosen lens, as a headline figure with a caption. */
export function habitCards(sessions: Session[], today: string, lens: Lens): Highlight[] {
  const first = firstDay(sessions);
  if (!first) return [];
  const out: Highlight[] = [];
  const word = lens === 'pages' ? 'page' : 'night';

  const span = monthIndex(today.slice(0, 7)) - monthIndex(first.slice(0, 7)) + 1;
  const months = monthly(sessions, today, Math.max(1, span)).filter((m) => m.tracked && m[lens] > 0);
  if (months.length >= 2) {
    // A tie goes to the more recent month.
    const best = months.reduce((a, b) => (b[lens] >= a[lens] ? b : a));
    const name = monthName(`${best.key}-01`);
    out.push({
      kicker: 'Best month',
      value: plural(best[lens], word),
      detail: best.current ? `${name}, and it is this month` : name,
      text: best.current ? `${name} is your best month yet: ${plural(best[lens], word)}.` : `Your best month: ${name}, ${plural(best[lens], word)}.`,
    });
  }

  const nights = new Map<string, number>();
  for (const s of sessions) nights.set(s.date, (nights.get(s.date) ?? 0) + s.pages);

  if (lens === 'nights') {
    const weeks = new Map<string, number>();
    for (const d of nights.keys()) weeks.set(weekStart(d), (weeks.get(weekStart(d)) ?? 0) + 1);
    if (weeks.size >= 2 || [...weeks.values()].some((n) => n >= 3)) {
      const [start, n] = [...weeks.entries()].reduce((a, b) => (b[1] > a[1] || (b[1] === a[1] && b[0] > a[0]) ? b : a));
      const range = `${shortDate(start)} to ${shortDate(addDays(start, 6))}`;
      out.push({ kicker: 'Best week', value: plural(n, 'night'), detail: range, text: `Best week: ${range}, ${plural(n, 'night')}.` });
    }
  }

  if (nights.size >= 2) {
    const [day, pages] = [...nights.entries()].reduce((a, b) => (b[1] > a[1] ? b : a));
    out.push({ kicker: 'Biggest night', value: plural(pages, 'page'), detail: shortDate(day), text: `Most in one night: ${plural(pages, 'page')}, ${shortDate(day)}.` });
  }
  return out.slice(0, 3);
}

/** The same highlights as plain sentences. */
export const habitHighlights = (sessions: Session[], today: string, lens: Lens): string[] => habitCards(sessions, today, lens).map((h) => h.text);

/** A year of days as GitHub draws it: columns of weeks (Sunday first), seven rows. Null pads either end. */
export function yearGrid(year: string) {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;
  const lead = new Date(`${start}T12:00:00Z`).getUTCDay();
  const total = daysBetween(start, end) + 1;
  const days: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => addDays(start, i))];
  while (days.length % 7) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  // A month's label sits over the first week that holds its 1st.
  const labels = weeks.map((w) => {
    const d = w.find((x) => x && x.endsWith('-01'));
    return d ? monthName(d).slice(0, 3) : '';
  });
  return { weeks, labels };
}

/** The window of six months a strip offset lands on: index of its first month. */
export const windowStart = (offset: number, monthWidth: number, count: number) => Math.max(0, Math.min(count - 6, Math.round(offset / monthWidth)));
