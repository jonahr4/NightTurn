import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Field, Segments } from '../components/controls';
import { PageField, pageValue, readPage, type PageValue } from '../components/forms';
import { Keyboard, View } from 'react-native';
import { Countdown } from '../components/Countdown';
import { Cover } from '../components/Cover';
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
import { DEFAULT_LAP_PERCENT, LAP_PERCENTS, lapChoices, percentPages, type Book, type LapUnit, type Settings } from '../lib/types';
import { radius, space, useColors } from '../theme';

export default function Start() {
  const lib = useLib();
  const live = useLive();
  const router = useRouter();
  const params = useLocalSearchParams<{ book?: string }>();
  // What is typed, kept for each book, so changing the book and back loses nothing.
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  // Set once the form is accepted: the countdown is up, and the clock starts from this when it ends.
  const [ready, setReady] = useState<Ready | null>(null);
  const book = lib.books.find((b) => b.id === params.book) ?? currentBooks(lib)[0] ?? lib.books[0];
  const choices = startChoices(lib.books, book?.id);

  // The countdown stays up, its ring full, as this sheet slides away for the timer it started.
  if (live && !ready) {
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
  // Every book gets this same layout: the book card, with Change to pick another in a sheet over
  // the form (screens/StartBook), which comes back here with ?book=. The form stays put under it.
  const draft = drafts[book.id] ?? freshDraft(book, lib.settings);
  return (
    <StartForm
      book={book}
      draft={draft}
      ready={ready}
      onReady={setReady}
      onEdit={(d) => setDrafts({ ...drafts, [book.id]: { ...draft, ...d } })}
      onChange={
        choices.length > 1
          ? () => {
              Keyboard.dismiss();
              // navigate, not push: a double tap opens one sheet.
              router.navigate({ pathname: '/start-book', params: { book: book.id } });
            }
          : undefined
      }
    />
  );
}

/** What the form holds for one book until the clock starts. */
type Draft = { total: string; from: PageValue; size: number; unit: LapUnit; percent: number };

/** The checked starting page and page count the countdown is holding. */
type Ready = { page: number; pages: number };

/** A book's own starting point: its page count and bookmark, and your usual laps. */
const freshDraft = (book: Book, settings: Settings): Draft => ({
  total: book.total_pages ? String(book.total_pages) : '',
  from: pageValue(book.total_pages && book.current_page >= book.total_pages ? 0 : book.current_page),
  size: settings.lap_pages,
  unit: settings.lap_unit ?? 'page',
  percent: settings.lap_percent ?? DEFAULT_LAP_PERCENT,
});

function StartForm({ book, draft, ready, onReady, onEdit, onChange }: { book: Book; draft: Draft; ready: Ready | null; onReady: (r: Ready | null) => void; onEdit: (d: Partial<Draft>) => void; onChange?: () => void }) {
  const lib = useLib();
  const router = useRouter();
  const estimated = !!book.meta?.pages_estimated;
  const { total, from, size, unit, percent } = draft;
  const { error, attempt } = useAttempt();
  // The book the error is about, so it does not follow you to another one.
  const [tried, setTried] = useState('');
  const pace = averagePace(lib.sessions);
  const totalNumber = Number(total) || 0;

  const start = () => {
    setTried(book.id);
    attempt(() => {
      const pages = readTotal(total, book.total_pages);
      const page = readPage(from, pages, 'Starting page');
      if (pages && page >= pages) throw new Error("That's the last page. Start from an earlier one.");
      Keyboard.dismiss();
      onReady({ page, pages });
    });
  };
  /** The countdown is over: start the clock. If that fails, the form comes back with the reason. */
  const go = ({ page, pages }: Ready) =>
    attempt(() => {
      try {
        startTimer(book.id, page, size, pages, { unit, percent });
      } catch (e) {
        onReady(null);
        throw e;
      }
      router.replace('/timer');
    });

  const fromPage = parsePage(from.text, from.unit, totalNumber);
  // A percent of the book is only a number of pages once the page count is known.
  const byPercent = unit === 'percent' && totalNumber > 0;
  const lapPages = byPercent ? percentPages(percent, totalNumber) : size;
  const left = totalNumber && fromPage !== null ? Math.max(0, totalNumber - fromPage) : null;

  const form = (
    <Sheet
      title="Start reading"
      footer={
        <>
          {error && tried === book.id ? (
            <Text color="bad" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" icon="play" title="Start the clock" onPress={start} />
        </>
      }
    >
      <Tonight book={book} onChange={onChange} />

      <Section title="Where you are" first>
        <PageField label="Starting from" value={from} onChange={(from) => onEdit({ from })} total={totalNumber} />
        <Field
          label={book.total_pages || estimated ? 'Pages in your copy' : 'How many pages is it? (optional)'}
          value={total}
          onChangeText={(total) => onEdit({ total })}
          keyboardType="number-pad"
          hint={estimated ? 'The catalogue guessed this. Check it against your book.' : book.total_pages ? 'Change it if your edition is longer or shorter.' : 'Used for progress and finish estimates.'}
        />
      </Section>

      <Section title="Laps" note="The timer marks each one as you read.">
        <Segments label="Measure laps in" options={[['page', 'Pages per lap'], ['percent', 'Percent per lap']]} value={unit} onChange={(unit) => onEdit({ unit })} />
        {byPercent ? (
          <Segments key="percent" label="Percent per lap" options={LAP_PERCENTS.map((n) => [n, `${n}%`])} value={percent} onChange={(percent) => onEdit({ percent })} />
        ) : (
          <Segments key="pages" label="Pages per lap" options={lapChoices(lib.settings.lap_pages).map((n) => [n, `${n} pages`])} value={size} onChange={(size) => onEdit({ size })} />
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
  return (
    <View style={{ flex: 1 }}>
      {/* The form stays as it was under the countdown, for Cancel, but out of a screen reader's way. */}
      <View style={{ flex: 1 }} aria-hidden={!!ready}>
        {form}
      </View>
      {ready ? <Countdown title={book.title} onDone={() => go(ready)} onCancel={() => onReady(null)} /> : null}
    </View>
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
