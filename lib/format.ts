export function clock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** A clock time as a screen reader should say it. */
export const spoken = (seconds: number) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)} minutes ${s % 60} seconds`;
};

export function duration(seconds: number): string {
  if (!seconds) return '0m';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** Accepts "42:33", "1:02:05" or plain minutes ("42"). Returns seconds, or null. */
export function parseClock(raw: string): number | null {
  const str = raw.trim();
  if (!/^\d+(:\d{1,2}){0,2}$/.test(str)) return null;
  const parts = str.split(':').map(Number);
  if (parts.length === 1) return parts[0] * 60;
  if (parts.slice(1).some((n) => n > 59)) return null;
  return parts.reduce((n, p) => n * 60 + p, 0);
}

export const percentOf = (page: number, total: number) => (total > 0 ? Math.min(100, Math.floor((page / total) * 100)) : 0);

/** A page number, or a percent when `unit` says so or the text ends in %. */
export function parsePage(raw: string, unit: 'page' | 'percent', total: number): number | null {
  const str = raw.trim().replace(',', '.');
  if (!str) return null;
  const asPercent = str.endsWith('%') || unit === 'percent';
  const n = Number(str.replace(/%$/, ''));
  if (!Number.isFinite(n) || n < 0) return null;
  if (asPercent) {
    if (!total || n > 100) return null;
    return Math.round((n / 100) * total);
  }
  if (!Number.isInteger(n) || (total && n > total)) return null;
  return n;
}

export const count = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** "1 page", "2 pages", "1,204 pages". Give the plural when an added s is wrong: plural(n, 'entry', 'entries'). */
export const plural = (n: number, word: string, many = `${word}s`) => `${count(n)} ${n === 1 ? word : many}`;
/**
 * Seconds a page, written the same way on every screen: one decimal below 100, whole seconds from
 * 100 up (a page that slow needs no tenths), and a dash when there is no pace.
 */
export const paceText = (pace: number | null | undefined) => (pace == null || !Number.isFinite(pace) ? '-' : pace < 100 ? pace.toFixed(1) : String(Math.round(pace)));
/** The unit beside a pace figure. Sentences spell it out ("seconds a page"); figures use this. */
export const PACE_UNIT = 's/page';
/** A pace with its unit, e.g. "63.8 s/page". */
export const paceWithUnit = (pace: number | null | undefined) => `${paceText(pace)} ${PACE_UNIT}`;
