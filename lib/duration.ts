// Session lengths on the iOS countdown wheel, which holds hours and minutes only.

const DEFAULT = 25 * 60;

/** The wheel's position for a length in seconds (25 minutes when there is none yet). */
export function toWheel(seconds: number | null): Date {
  const minutes = Math.min(23 * 60 + 59, Math.floor((seconds ?? DEFAULT) / 60));
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60, 0);
}

/** Seconds from the wheel. Left on the same minute, the exact seconds already there are kept. */
export function fromWheel(date: Date, previous: number | null): number {
  const minutes = Math.max(1, date.getHours() * 60 + date.getMinutes());
  return previous != null && Math.floor(previous / 60) === minutes ? previous : minutes * 60;
}
