// ISBNs from what a barcode scanner reads. Book barcodes are EAN-13 starting 978 or 979.

const digits = (s: string) => String(s ?? '').replace(/[\s-]/g, '').toUpperCase();

export function valid13(s: string) {
  const d = digits(s);
  if (!/^\d{13}$/.test(d)) return false;
  const sum = [...d.slice(0, 12)].reduce((t, ch, i) => t + Number(ch) * (i % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(d[12]);
}

export function valid10(s: string) {
  const d = digits(s);
  if (!/^\d{9}[\dX]$/.test(d)) return false;
  const sum = [...d].reduce((t, ch, i) => t + (ch === 'X' ? 10 : Number(ch)) * (10 - i), 0);
  return sum % 11 === 0;
}

/** ISBN-10 to ISBN-13. */
export function to13(s: string) {
  const d = digits(s);
  if (!valid10(d)) return null;
  const body = `978${d.slice(0, 9)}`;
  const sum = [...body].reduce((t, ch, i) => t + Number(ch) * (i % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
}

export type ScanResult = { isbn: string } | { problem: string };

/** What to do with one barcode read. */
export function readBarcode(data: string): ScanResult {
  const d = digits(data);
  if (/^97[89]\d{10}$/.test(d)) return valid13(d) ? { isbn: d } : { problem: 'That barcode did not read cleanly. Hold steady and try again.' };
  if (valid10(d)) return { isbn: to13(d)! };
  if (/^\d{12}$/.test(d) || /^\d{5}$/.test(d)) return { problem: 'That looks like a price or store code. Look for the barcode that starts with 978 or 979.' };
  return { problem: 'That is not a book barcode. Look for the one that starts with 978 or 979.' };
}
