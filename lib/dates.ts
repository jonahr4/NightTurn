// Calendar days are plain YYYY-MM-DD strings in the phone's local time.
const pad = (n: number) => String(n).padStart(2, '0');

export function dayOf(when: number | string | Date = Date.now()): string {
  const d = new Date(when);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const noon = (day: string) => Date.parse(`${day}T12:00:00Z`);
export const addDays = (day: string, n: number) => new Date(noon(day) + n * 864e5).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((noon(b) - noon(a)) / 864e5);
export const weekdayIndex = (day: string) => new Date(noon(day)).getUTCDay();
export const weekStart = (day: string) => addDays(day, -weekdayIndex(day));

export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(noon(s)) && addDays(s, 0) === s;

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const monthName = (day: string) => MONTHS[Number(day.slice(5, 7)) - 1];
export const monthShort = (day: string) => monthName(day).slice(0, 3);
export const weekdayName = (day: string) => WEEKDAYS[weekdayIndex(day)];
/** "Dec 5" */
export const shortDate = (day: string) => `${monthShort(day)} ${Number(day.slice(8, 10))}`;
/** "Dec 5, 2026" */
export const longDate = (day: string) => `${shortDate(day)}, ${day.slice(0, 4)}`;
export function timeOfClock(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  return `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}
