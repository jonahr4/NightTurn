import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { confirmRemove, useTimed } from '../components/BookActions';
import { Button, Field } from '../components/controls';
import { DateField } from '../components/DateField';
import { PageField, pageValue, readPage, readWhole } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { dayOf } from '../lib/dates';
import { updateBook } from '../lib/db/write';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { REMOVE_LABEL } from '../lib/remove';
import { act, useBook, useLib } from '../lib/store';
import type { Book } from '../lib/types';
import { space } from '../theme';

export default function EditBook() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return book ? <Form book={book} /> : <Sheet title="That book is gone" />;
}

/** Under the button: what removing does, before you press it. */
const removeNote = (sessions: number) => (sessions ? `Takes it out of your library, with its ${plural(sessions, 'reading session')} and notes.` : 'Takes it out of your library, with any notes.');

function Form({ book }: { book: Book }) {
  const close = useClose();
  const lib = useLib();
  const timed = useTimed(book);
  const { error, attempt } = useAttempt();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [total, setTotal] = useState(book.total_pages ? String(book.total_pages) : '');
  const [current, setCurrent] = useState(pageValue(book.current_page));
  const [series, setSeries] = useState(book.series?.name ?? '');
  const [position, setPosition] = useState(book.series?.position ? String(book.series.position) : '');
  const [finished, setFinished] = useState(book.finished);
  // A backup can bring in a finish date on a book that is not on Read. The book page shows that date, so it can be changed here too.
  const hasFinish = book.shelf === 'read' || !!book.finished;

  const save = () =>
    attempt(() => {
      const pages = readWhole(total, 'Total pages');
      // Percent refers to the total being saved.
      const page = readPage(current, pages, 'Current page');
      if (position.trim() && !(Number(position) > 0)) throw new Error('Book number is a number, or empty.');
      act((db) =>
        updateBook(db, book.id, {
          title,
          author,
          total_pages: pages,
          current_page: page,
          series: series.trim() ? { name: series, position: Number(position) || null } : null,
          confirm_pages: true,
          ...(hasFinish && finished ? { finished } : {}),
        }),
      );
      haptic.tap();
      close();
    });

  return (
    <Sheet
      title="Edit details"
      closeLabel="Close without saving"
      footer={
        <>
          {error ? (
            <Text color="bad" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" title="Save changes" onPress={save} />
        </>
      }
    >
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field label="Author" value={author} onChangeText={setAuthor} autoCapitalize="words" textContentType="name" />
      <Field label="Total pages" value={total} onChangeText={setTotal} keyboardType="number-pad" />
      <PageField label="Current page" value={current} onChange={setCurrent} total={Number(total) || 0} />
      <Field label="Series" value={series} onChangeText={setSeries} placeholder="None" />
      <Field label="Book number in the series" value={position} onChangeText={setPosition} keyboardType="decimal-pad" />
      {hasFinish ? <DateField label={finished ? 'Finished on' : 'Finished on (not recorded)'} value={finished} max={dayOf()} onChange={setFinished} /> : null}
      {/* The one way off the shelf, the same as the long press on Books and the book page. */}
      <View style={{ gap: space.xs, paddingTop: space.lg }}>
        <Button kind="danger" title={REMOVE_LABEL} disabled={timed} onPress={() => confirmRemove(book, close)} />
        <Text variant="caption" center>
          {timed ? 'The timer is running on this book. Stop it to remove the book.' : removeNote(lib.sessions.filter((s) => s.book_id === book.id).length)}
        </Text>
      </View>
    </Sheet>
  );
}
