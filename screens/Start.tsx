import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Segments } from '../components/controls';
import { PageField, pageValue, readPage } from '../components/forms';
import { ScrollView, View } from 'react-native';
import { Cover } from '../components/Cover';
import { CoverChoice } from '../components/CoverChoice';
import { Empty, Figures, Meter, Section, Sheet } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useAttempt } from '../hooks';
import { startTimer } from '../lib/actions';
import { clock, parsePage, plural } from '../lib/format';
import { readTotal } from '../lib/pages';
import { startChoices } from '../lib/start';
import { useLib, useLive } from '../lib/store';
import { averagePace, currentBooks } from '../lib/stats';
import { DEFAULT_LAP_PERCENT, LAP_PERCENTS, lapChoices, percentPages, type Book, type LapUnit } from '../lib/types';
import { radius, space, useColors } from '../theme';

export default function Start() {
  const lib = useLib();
  const live = useLive();
  const router = useRouter();
  const params = useLocalSearchParams<{ book?: string }>();
  const [chosen, setChosen] = useState(params.book);
  const book = lib.books.find((b) => b.id === chosen) ?? currentBooks(lib)[0] ?? lib.books[0];
  const choices = startChoices(lib.books, book?.id);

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
  // Keyed by book, so each one starts from its own bookmark, and every book gets this same layout:
  // the book card, with Change to pick another from their covers.
  return <StartForm key={book.id} book={book} choices={choices} onChoose={setChosen} />;
}

function StartForm({ book, choices, onChoose }: { book: Book; choices: Book[]; onChoose: (id: string) => void }) {
  const lib = useLib();
  const router = useRouter();
  const estimated = !!book.meta?.pages_estimated;
  const [total, setTotal] = useState(book.total_pages ? String(book.total_pages) : '');
  const [from, setFrom] = useState(pageValue(book.total_pages && book.current_page >= book.total_pages ? 0 : book.current_page));
  const [size, setSize] = useState(lib.settings.lap_pages);
  const [unit, setUnit] = useState<LapUnit>(lib.settings.lap_unit ?? 'page');
  const [percent, setPercent] = useState(lib.settings.lap_percent ?? DEFAULT_LAP_PERCENT);
  const [picking, setPicking] = useState(false);
  const { error, attempt } = useAttempt();
  const pace = averagePace(lib.sessions);
  const totalNumber = Number(total) || 0;

  const start = () =>
    attempt(() => {
      const pages = readTotal(total, book.total_pages);
      const page = readPage(from, pages, 'Starting page');
      if (pages && page >= pages) throw new Error("That's the last page. Start from an earlier one.");
      startTimer(book.id, page, size, pages, { unit, percent });
      router.replace('/timer');
    });

  const fromPage = parsePage(from.text, from.unit, totalNumber);
  // A percent of the book is only a number of pages once the page count is known.
  const byPercent = unit === 'percent' && totalNumber > 0;
  const lapPages = byPercent ? percentPages(percent, totalNumber) : size;
  const left = totalNumber && fromPage !== null ? Math.max(0, totalNumber - fromPage) : null;

  return (
    <Sheet
      title="Start reading"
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
      {picking ? <CoverPicker books={choices} value={book.id} onChoose={(id) => { onChoose(id); setPicking(false); }} /> : <Tonight book={book} onChange={choices.length > 1 ? () => setPicking(true) : undefined} />}

      <Section title="Where you are" first>
        <PageField label="Starting from" value={from} onChange={setFrom} total={totalNumber} />
        <Field
          label={book.total_pages || estimated ? 'Pages in your copy' : 'How many pages is it? (optional)'}
          value={total}
          onChangeText={setTotal}
          keyboardType="number-pad"
          hint={estimated ? 'The catalogue guessed this. Check it against your book.' : book.total_pages ? 'Change it if your edition is longer or shorter.' : 'Used for progress and finish estimates.'}
        />
      </Section>

      <Section title="Laps" note="The timer marks each one as you read.">
        <Segments label="Measure laps in" options={[['page', 'Pages per lap'], ['percent', 'Percent per lap']]} value={unit} onChange={setUnit} />
        {byPercent ? (
          <Segments key="percent" label="Percent per lap" options={LAP_PERCENTS.map((n) => [n, `${n}%`])} value={percent} onChange={setPercent} />
        ) : (
          <Segments key="pages" label="Pages per lap" options={lapChoices(lib.settings.lap_pages).map((n) => [n, `${n} pages`])} value={size} onChange={setSize} />
        )}
        {byPercent ? <Text variant="caption">{`${percent}% of ${plural(totalNumber, 'page')} is ${plural(lapPages, 'page')} a lap.`}</Text> : null}
        {unit === 'percent' && !byPercent ? (
          <Text variant="caption" accessibilityLiveRegion="polite">
            Percent laps need the number of pages in your copy.{book.total_pages ? '' : ' Add it above, or this session will lap in pages.'}
          </Text>
        ) : null}
        {pace ? (
          <Figures
            items={[
              { label: 'Time to beat each lap', value: clock(pace * lapPages) },
              ...(left ? [{ label: 'To the last page', value: plural(Math.ceil(left / lapPages), 'lap') }] : []),
            ]}
          />
        ) : (
          <Text color="dim">This session sets your first pace. After it, each lap has a time to beat.</Text>
        )}
      </Section>
    </Sheet>
  );
}

/** The book you're about to read, as the object it is. */
function Tonight({ book, onChange }: { book: Book; onChange?: () => void }) {
  const c = useColors();
  const body = (
    <>
      <Cover book={book} size="m" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading" numberOfLines={2}>
          {book.title}
        </Text>
        {book.author ? (
          <Text variant="caption" numberOfLines={1}>
            {book.author}
          </Text>
        ) : null}
        {book.total_pages ? (
          <View style={{ gap: space.xs, marginTop: space.xs }}>
            <Meter value={book.current_page} max={book.total_pages} label={`${book.title} progress`} track={c.line} />
            <Text variant="caption">{book.current_page ? `Bookmark at page ${book.current_page} of ${book.total_pages}` : `${book.total_pages} pages, not started`}</Text>
          </View>
        ) : book.current_page ? (
          <Text variant="caption">Bookmark at page {book.current_page}</Text>
        ) : null}
      </View>
      {onChange ? (
        <Text variant="label" color="accent">
          Change
        </Text>
      ) : null}
    </>
  );
  const style = { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.panel, backgroundColor: c.raised } as const;
  return onChange ? (
    <Press onPress={onChange} scale={0.985} accessibilityLabel={`${book.title}. Read a different book`} style={style}>
      {body}
    </Press>
  ) : (
    <View style={style} accessible accessibilityLabel={`${book.title}${book.author ? ` by ${book.author}` : ''}`}>
      {body}
    </View>
  );
}

/** Your books side by side by their covers. Choosing one goes back to the usual Start view for it. */
function CoverPicker({ books, value, onChoose }: { books: Book[]; value: string; onChoose: (id: string) => void }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label">Which book?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
        {books.map((b) => {
          const now = b.id === value;
          return (
            <Press
              key={b.id}
              onPress={() => onChoose(b.id)}
              accessibilityLabel={`${b.title}${b.author ? ` by ${b.author}` : ''}${now ? ', current choice' : ''}`}
              style={{ width: 100, gap: space.xs, alignItems: 'center', justifyContent: 'flex-start', minHeight: 0, minWidth: 0 }}
            >
              <CoverChoice book={b} current={now} />
              <Text variant="caption" numberOfLines={2} color={now ? 'ink' : 'dim'} style={{ textAlign: 'center' }}>
                {b.title}
              </Text>
            </Press>
          );
        })}
      </ScrollView>
    </View>
  );
}
