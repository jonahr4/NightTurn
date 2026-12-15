// Reading page numbers typed into forms.

/** A total page count typed by the reader. A book that has one can change it but not lose it. */
export function readTotal(input: string, existing: number): number {
  const raw = input.trim();
  if (!raw) {
    if (existing > 0) throw new Error('Enter the page count of your copy.');
    return 0;
  }
  if (!/^\d{1,5}$/.test(raw)) throw new Error('Pages in your copy must be a whole number.');
  const n = Number(raw);
  if (n === 0 && existing > 0) throw new Error('Enter the page count of your copy.');
  return n;
}
