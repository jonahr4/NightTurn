import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Segments } from '../components/controls';
import { BookPicker, PageField, pageValue, readPage } from '../components/forms';
import { Empty, Sheet } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt } from '../hooks';
import { startTimer } from '../lib/actions';
import { clock } from '../lib/format';
import { readTotal } from '../lib/pages';
import { useLib, useLive } from '../lib/store';
import { averagePace, currentBooks } from '../lib/stats';
import { LAP_SIZES, type Book } from '../lib/types';

export default function Start() {
  const lib = useLib();
  const live = useLive();
  const router = useRouter();
  const params = useLocalSearchParams<{ book?: string }>();
  const [chosen, setChosen] = useState(params.book);
  const book = lib.books.find((b) => b.id === chosen) ?? currentBooks(lib)[0] ?? lib.books[0];
  const choices = lib.books.filter((b) => b.shelf !== 'read' || b.id === book?.id);

  if (live) {
    return (
      <Sheet title="A timer is already running">
        <Button kind="primary" title="Return to it" onPress={() => router.replace('/timer')} />
      </Sheet>
    );
  }
  if (!book) {
    return (
      <Sheet title="Start reading">
        <Empty title="Add a book first">
          <Button kind="primary" title="Add a book" onPress={() => router.replace('/add')} />
        </Empty>
      </Sheet>
    );
  }
  // Keyed by book, so each one starts from its own bookmark. Opened from a book, it is that
  // book: the picker only appears from a general Start reading, or when asked for.
  return <StartForm key={book.id} book={book} choices={choices} onChoose={setChosen} fixed={!!params.book && book.id === params.book} />;
}

function StartForm({ book, choices, onChoose, fixed }: { book: Book; choices: Book[]; onChoose: (id: string) => void; fixed: boolean }) {
  const lib = useLib();
  const router = useRouter();
  const estimated = !!book.meta?.pages_estimated;
  const [total, setTotal] = useState(book.total_pages ? String(book.total_pages) : '');
  const [from, setFrom] = useState(pageValue(book.total_pages && book.current_page >= book.total_pages ? 0 : book.current_page));
  const [size, setSize] = useState(lib.settings.lap_pages);
  const [picking, setPicking] = useState(!fixed);
  const { error, attempt } = useAttempt();
  const pace = averagePace(lib.sessions);
  const totalNumber = Number(total) || 0;

  const start = () =>
    attempt(() => {
      const pages = readTotal(total, book.total_pages);
      const page = readPage(from, pages, 'Starting page');
      if (pages && page >= pages) throw new Error("That's the last page. Start from an earlier one.");
      startTimer(book.id, page, size, pages);
      router.replace('/timer');
    });

  return (
    <Sheet
      title="Start reading"
      subtitle={picking ? undefined : `${book.title}${book.author ? ` by ${book.author}` : ''}`}
      footer={
        <>
          {error ? (
            <Text color="bad" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" icon="play" title="Start the clock" onPress={start} />
        </>
      }
    >
      {picking ? (
        <BookPicker books={choices} value={book.id} onChange={onChoose} />
      ) : choices.length > 1 ? (
        <Button kind="text" title="Read a different book" onPress={() => setPicking(true)} style={{ alignSelf: 'flex-start' }} />
      ) : null}
      <Field
        label={estimated ? 'Pages in your copy' : book.total_pages ? 'Pages in your copy' : 'How many pages is it? (optional)'}
        value={total}
        onChangeText={setTotal}
        keyboardType="number-pad"
        hint={estimated ? 'The catalogue guessed this. Check it against your book.' : book.total_pages ? 'Change it if your edition is longer or shorter.' : 'Used for progress and finish estimates.'}
      />
      <PageField label="Starting from" value={from} onChange={setFrom} total={totalNumber} />
      <Text variant="label">Pages per lap</Text>
      <Segments label="Pages per lap" options={LAP_SIZES.map((n) => [n, String(n)])} value={size} onChange={setSize} />
      <Text color="dim">{pace ? `Time to beat per lap: ${clock(pace * size)}.` : 'This session sets your first pace.'}</Text>
    </Sheet>
  );
}
