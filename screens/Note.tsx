import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Field, Segments } from '../components/controls';
import { BookPicker, readWhole } from '../components/forms';
import { Empty, Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { resumeAfterNote } from '../lib/actions';
import { uid } from '../lib/clean';
import { confirmDestructive } from '../lib/confirm';
import { dayOf } from '../lib/dates';
import { addNote, deleteNote, editNote } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';
import { currentBooks } from '../lib/stats';
import type { NoteKind } from '../lib/types';

export default function Note() {
  const params = useLocalSearchParams<{ id?: string; book?: string; session?: string; page?: string; held?: string }>();
  const lib = useLib();
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [existing] = useState(() => lib.notes.find((n) => n.id === params.id));
  const [bookId, setBookId] = useState(existing?.book_id ?? params.book ?? currentBooks(lib)[0]?.id ?? lib.books[0]?.id);
  const book = lib.books.find((b) => b.id === bookId);
  const [kind, setKind] = useState<NoteKind>(existing?.kind ?? 'note');
  const [body, setBody] = useState(existing?.text ?? '');
  const [page, setPage] = useState(existing ? String(existing.page ?? '') : (params.page ?? (book?.current_page ? String(book.current_page) : '')));

  // Opened from a running timer: it was held for the note, so pick it up again on the way
  // out, whether the note was saved or not.
  const held = params.held === '1';
  useEffect(() => (held ? () => resumeAfterNote(true) : undefined), [held]);

  if (!book) {
    return (
      <Sheet title="Keep something">
        <Empty title="Add a book first" />
      </Sheet>
    );
  }

  const save = () =>
    attempt(() => {
      const number = page.trim() ? readWhole(page, 'Page') : null;
      act((db) =>
        existing
          ? editNote(db, existing.id, { kind, text: body, page: number })
          : addNote(db, { id: uid('n'), book_id: book.id, kind, text: body, page: number, at: new Date().toISOString(), date: dayOf(), session_id: params.session }),
      );
      haptic.tap();
      close();
    });

  return (
    <Sheet
      title={existing ? (existing.kind === 'quote' ? 'Edit quote' : 'Edit note') : 'Keep something'}
      subtitle={held ? `${book.title}. The timer is paused while you write.` : book.title}
      footer={
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button kind="primary" title="Save" onPress={save} />
        </>
      }
    >
      <Segments label="Kind" options={[['note', 'Note'], ['quote', 'Quote']]} value={kind} onChange={setKind} />
      {!existing && !params.book ? <BookPicker books={lib.books} value={book.id} onChange={(id) => { setBookId(id); setPage(String(lib.books.find((b) => b.id === id)?.current_page || '')); }} /> : null}
      <Field label="Text" value={body} onChangeText={setBody} multiline autoFocus={!existing} maxLength={4000} placeholder="A line worth keeping, or what you thought" />
      <Field label="Page (optional)" value={page} onChangeText={setPage} keyboardType="number-pad" />
      {existing ? (
        <Button kind="danger" title="Delete" onPress={() => confirmDestructive(`Delete this ${existing.kind}?`, 'It cannot be brought back from here.', 'Delete', () => { close(); act((db) => deleteNote(db, existing.id)); })} />
      ) : null}
    </Sheet>
  );
}
