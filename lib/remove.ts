// What removing a book from your bookshelf takes with it, in the words the confirmation uses.
// One action, reached from Edit details, the book page, and a long press or left swipe on a shelf.
import { duration, plural } from './format';
import { totals } from './stats';
import type { Book, Session } from './types';

export const REMOVE_LABEL = 'Remove from bookshelf';

export function removeWords(book: Pick<Book, 'title'>, sessions: Pick<Session, 'pages' | 'seconds'>[], notes: number): { title: string; message: string; action: string } {
  const t = totals(sessions as Session[]);
  const reading = sessions.length ? `${plural(sessions.length, 'reading session')} (${plural(t.pages, 'page')}${t.seconds ? `, ${duration(t.seconds)}` : ''})` : '';
  const goes = [reading, notes ? plural(notes, 'note') : ''].filter(Boolean);
  const withIt = goes.length ? ` Its ${goes.join(' and ')} ${goes.length > 1 || sessions.length + notes > 1 ? 'go' : 'goes'} too.` : '';
  const counts = sessions.length ? ' Your stats, streak and badges stop counting that reading.' : '';
  return {
    title: 'Remove from your bookshelf?',
    message: `${book.title} leaves your library.${withIt}${counts} This cannot be undone.`,
    action: 'Remove book',
  };
}
