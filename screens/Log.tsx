// For pages read away from the timer, including a night that never got recorded.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Field } from '../components/controls';
import { DateField } from '../components/DateField';
import { BookPicker, PageField, pageValue, readPage } from '../components/forms';
import { Empty, Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import { uid } from '../lib/clean';
import { dayOf } from '../lib/dates';
import { logSession } from '../lib/db/write';
import { parseClock } from '../lib/format';
import { haptic } from '../lib/haptics';
import { act, useLib, useStore } from '../lib/store';
import { currentBooks } from '../lib/stats';
import type { Book } from '../lib/types';

export default function Log() {
  const lib = useLib();
  const params = useLocalSearchParams<{ book?: string }>();
  const [chosen, setChosen] = useState(params.book);
  const book = lib.books.find((b) => b.id === chosen) ?? currentBooks(lib)[0] ?? lib.books[0];
  if (!book) {
    return (
      <Sheet title="Log by hand">
        <Empty title="Add a book first" />
      </Sheet>
    );
  }
  return <Form key={book.id} book={book} onChoose={setChosen} />;
}

function Form({ book, onChoose }: { book: Book; onChoose: (id: string) => void }) {
  const lib = useLib();
  const router = useRouter();
  const close = useClose();
  const { error, attempt } = useAttempt();
  const [from, setFrom] = useState(pageValue(book.current_page));
  const [to, setTo] = useState(pageValue(null));
  const [time, setTime] = useState('');
  const [date, setDate] = useState(dayOf());

  const save = () =>
    attempt(() => {
      const start = readPage(from, book.total_pages, 'From');
      const end = readPage(to, book.total_pages, 'To');
      const seconds = time.trim() ? parseClock(time) : null;
      if (time.trim() && !seconds) throw new Error('Time looks like 25:30, or 1:05:00.');
      const today = dayOf();
      if (!date || date > today) throw new Error('Pick a date up to today.');
      // Back-dated entries sit at the evening of their day so they sort correctly.
      const at = date === today ? new Date().toISOString() : new Date(`${date}T21:00:00`).toISOString();
      const id = uid('s');
      const before = useStore.getState().lib;
      act((db) => logSession(db, { id, book_id: book.id, at, date, start_page: start, end_page: end, seconds }));
      useStore.setState({ before });
      haptic.tap();
      const finished = book.shelf !== 'read' && useStore.getState().lib.books.find((b) => b.id === book.id)?.shelf === 'read';
      close();
      if (finished) router.push({ pathname: '/finished/[id]', params: { id: book.id, session: id } });
      else if (date === today) router.push(`/recap/${id}`);
    });

  return (
    <Sheet
      title="Log by hand"
      subtitle="For pages you read away from the timer."
      footer={
        <>
          {error ? <Text color="bad">{error}</Text> : null}
          <Button kind="primary" title="Log pages" onPress={save} />
        </>
      }
    >
      <BookPicker books={lib.books} value={book.id} onChange={onChoose} />
      <PageField label="From" value={from} onChange={setFrom} total={book.total_pages} />
      <PageField label="To" value={to} onChange={setTo} total={book.total_pages} />
      <Field label="Time (optional)" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder="25:00" />
      <DateField label="Date" value={date} max={dayOf()} onChange={setDate} />
    </Sheet>
  );
}
