// The words that turn a year's numbers into a headline. Everything comes from the log.
import { MONTHS } from './dates';
import { plural } from './format';

type Review = { months: number[]; pages: number; nights: number; topBook: [{ title: string; author: string }, number] | null; topAuthor: [string, number] | null };

/** The month with the most pages, or null when nothing was read. Ties go to the later month. */
export function bestMonth(months: number[]): { index: number; name: string; pages: number } | null {
  let index = -1;
  months.forEach((p, i) => {
    if (p > 0 && (index < 0 || p >= months[index])) index = i;
  });
  return index < 0 ? null : { index, name: MONTHS[index], pages: months[index] };
}

/** A whole-number share, never rounding a real part up to 100 or down to 0. */
export function share(part: number, whole: number) {
  if (!whole || !part) return 0;
  const p = Math.round((part / whole) * 100);
  return part < whole ? Math.min(99, Math.max(1, p)) : 100;
}

export function yearStory(y: Review) {
  const month = bestMonth(y.months);
  const active = y.months.filter((p) => p > 0).length;
  const book = y.topBook ? { title: y.topBook[0].title, pages: y.topBook[1], share: share(y.topBook[1], y.pages) } : null;
  // When one author wrote everything in the top book's share, the author line says nothing new.
  const author = y.topAuthor && !(y.topBook && y.topBook[0].author === y.topAuthor[0] && y.topBook[1] === y.topAuthor[1]) ? { name: y.topAuthor[0], pages: y.topAuthor[1], share: share(y.topAuthor[1], y.pages) } : null;
  return {
    month,
    monthLine: month ? (active > 1 ? `${month.name} was your biggest month, with ${plural(month.pages, 'page')}.` : `All of it in ${month.name}.`) : null,
    perNight: y.nights ? Math.round(y.pages / y.nights) : 0,
    book,
    author,
  };
}
