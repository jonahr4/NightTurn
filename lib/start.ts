// Which books the Start reading sheet offers.
import { space } from '../theme/tokens';
import type { Book } from './types';

/** Books you could read now: everything not finished, plus the one already chosen even if finished. The chosen book comes first, then the ones you are reading. */
export function startChoices(books: Book[], chosenId?: string): Book[] {
  const open = books.filter((b) => b.shelf !== 'read' || b.id === chosenId);
  const rank = (b: Book) => (b.id === chosenId ? 0 : b.shelf === 'current' ? 1 : 2);
  return [...open].sort((a, b) => rank(a) - rank(b));
}

/** How many covers fit side by side in the picker. On an iPad the sheet is narrower than the screen (540 points). */
export function pickerColumns(screenWidth: number, cover: number): number {
  const room = Math.min(screenWidth, 540) - 2 * space.side;
  return Math.max(2, Math.floor(room / (cover + space.sm)));
}
