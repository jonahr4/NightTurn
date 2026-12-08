import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Button, Field } from '../components/controls';
import { DateField } from '../components/DateField';
import { PageField, pageValue, readPage, readWhole } from '../components/forms';
import { Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { dayOf } from '../lib/dates';
import { updateBook } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { act, useBook } from '../lib/store';
import type { Book } from '../lib/types';

export default function EditBook() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return book ? <Form book={book} /> : <Sheet title="That book is gone" />;
}

function Form({ book }: { book: Book }) {
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [total, setTotal] = useState(book.total_pages ? String(book.total_pages) : '');
  const [current, setCurrent] = useState(pageValue(book.current_page));
  const [series, setSeries] = useState(book.series?.name ?? '');
  const [position, setPosition] = useState(book.series?.position ? String(book.series.position) : '');
  const [finished, setFinished] = useState(book.finished);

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
          ...(book.shelf === 'read' && finished ? { finished } : {}),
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
      {book.shelf === 'read' ? <DateField label={finished ? 'Finished on' : 'Finished on (not recorded)'} value={finished} max={dayOf()} onChange={setFinished} /> : null}
    </Sheet>
  );
}
