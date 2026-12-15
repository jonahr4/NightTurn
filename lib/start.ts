// Which books the Start reading sheet offers.
import type { Book } from './types';

/** Books you could read now: everything not finished, plus the one already chosen even if finished. The chosen book comes first. */
export function startChoices(books: Book[], chosenId?: string): Book[] {
  const open = books.filter((b) => b.shelf !== 'read' || b.id === chosenId);
  return [...open].sort((a, b) => Number(b.id === chosenId) - Number(a.id === chosenId));
}
