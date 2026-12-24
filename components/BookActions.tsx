// What you can do to a book without opening it: move it to another shelf, edit its details, or
// remove it from your bookshelf. A long press on a shelf opens these in the app's one menu style;
// Edit details and the book page use the same remove, so it behaves the same everywhere.
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { confirmDestructive } from '../lib/confirm';
import { dayOf } from '../lib/dates';
import { moveBook, removeBook } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { REMOVE_LABEL, removeWords } from '../lib/remove';
import { act, useLive, useStore } from '../lib/store';
import { SHELF_NAMES, SHELVES, type Book, type Shelf } from '../lib/types';
import { HoldMenu, type HoldProps, type MenuAction, type MenuGroup } from './Menu';

/** Ask first, saying what goes with the book; then remove it. `after` runs once it is gone. */
export function confirmRemove(book: Book, after?: () => void) {
  // The library as it is at this moment, not as it was when the menu was drawn.
  const { sessions, notes } = useStore.getState().lib;
  const w = removeWords(book, sessions.filter((s) => s.book_id === book.id), notes.filter((n) => n.book_id === book.id).length);
  confirmDestructive(w.title, w.message, w.action, () => {
    act((db) => removeBook(db, book.id));
    haptic.tap();
    after?.();
  });
}

/** Whether the timer is running on this book; such a book cannot be removed until it stops. */
export const useTimed = (book: Book) => useLive()?.bookId === book.id;

export function useBookActions(book: Book): { groups: MenuGroup[]; actions: MenuAction[] } {
  const router = useRouter();
  const timed = useTimed(book);
  return {
    groups: [
      {
        title: 'Move to',
        options: SHELVES.map((s) => [s, SHELF_NAMES[s]]),
        value: book.shelf,
        onChange: (s) => act((db) => moveBook(db, book.id, s as Shelf, dayOf())),
      },
    ],
    actions: [{ label: 'Edit details', onPress: () => router.push(`/edit-book/${book.id}`) }, ...(timed ? [] : [{ label: REMOVE_LABEL, tone: 'danger' as const, onPress: () => confirmRemove(book) }])],
  };
}

/** A book on a shelf that opens its actions when held. */
export function BookHold({ book, children, style, liftY }: { book: Book; children: (hold: HoldProps) => ReactNode; style?: StyleProp<ViewStyle>; liftY?: number }) {
  const { groups, actions } = useBookActions(book);
  return (
    <HoldMenu heading={book.title} sub={book.author || undefined} groups={groups} actions={actions} style={style} liftY={liftY}>
      {children}
    </HoldMenu>
  );
}
