// Choosing your edition of a book you already have.
import { to13, valid10, valid13 } from './isbn';

/** An ISBN typed by the reader, as its 13 digits. Hyphens and spaces are fine; ISBN-10 is converted. */
export function readTypedIsbn(input: string): string {
  const d = String(input ?? '').replace(/[\s-]/g, '').toUpperCase();
  if (!d) throw new Error('Type the ISBN from the back of the book or the copyright page.');
  if (!/^(\d{13}|\d{9}[\dX])$/.test(d)) throw new Error('An ISBN has 10 or 13 digits.');
  if (d.length === 13 && valid13(d)) return d;
  if (d.length === 10 && valid10(d)) return to13(d)!;
  throw new Error('That ISBN has a typo. Check the digits against the book.');
}
