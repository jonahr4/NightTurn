import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { bookStatus, seriesText } from '../components/BookRow';
import { LineChart } from '../components/charts';
import { Beta } from '../components/Beta';
import { Button, Chips, Segments, Stars } from '../components/controls';
import { Cover } from '../components/Cover';
import { PageEdge } from '../components/PageEdge';
import { DateField } from '../components/DateField';
import { Empty, Figures, Row, Screen, Section } from '../components/layout';
import { NoteRow } from '../components/NoteRow';
import { Icon } from '../components/Icon';
import { Press } from '../components/Press';
import { SessionPoint } from '../components/SessionPoint';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { bookKey } from '../lib/csv';
import { addDays, longDate, shortDate } from '../lib/dates';
import { deleteBook, moveBook, updateBook } from '../lib/db/write';
import { confirmDestructive } from '../lib/confirm';
import { clock, duration, paceText, percentOf, plural } from '../lib/format';
import { forecast, forecastLine, paceFor } from '../lib/insights';
import { canMeasure } from '../lib/reader';
import { act, useLib, useLive } from '../lib/store';
import { averagePace, targetPlan, totals } from '../lib/stats';
import { SHELF_NAMES, SHELVES, type Shelf } from '../lib/types';
import { scanText } from '../lib/words';
import { wordStats, wordsLeft } from '../lib/wpm';
import { space, useColors } from '../theme';

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lib = useLib();
  const live = useLive();
  const router = useRouter();
  const c = useColors();
  const today = useToday();
  const [pick, setPick] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [more, setMore] = useState(false);
  const book = lib.books.find((b) => b.id === id);

  if (!book) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <Empty title="That book is gone" />
      </Screen>
    );
  }

  const mine = lib.sessions.filter((s) => s.book_id === book.id);
  const timed = mine.filter((s) => s.pace);
  const t = totals(mine);
  const pace = averagePace(mine);
  const f = forecast(lib, book, today);
  const plan = targetPlan(book, today);
  const notes = lib.notes.filter((n) => n.book_id === book.id).sort((a, b) => (a.page ?? 1e9) - (b.page ?? 1e9) || a.at.localeCompare(b.at));
  const meta = book.meta ?? {};
  const related = lib.books
    .filter((x) => x.id !== book.id && ((book.series && x.series?.name === book.series.name) || (book.author && bookKey(x.author, '') === bookKey(book.author, ''))))
    .sort((a, b) => (a.series?.position || 99) - (b.series?.position || 99));
  const left = book.total_pages ? Math.max(0, book.total_pages - book.current_page) : null;
  // Words: only for a scanned book, always labelled, never mixed silently with pages.
  const scan = meta.words;
  const byWords = wordsLeft(lib, book);
  const bookWpm = scan ? wordStats({ books: [book], sessions: mine }).overall : null;

  let trend: { words: string; tone: 'good' | 'bad' | 'dim' } | null = null;
  if (timed.length >= 2) {
    const half = Math.floor(timed.length / 2);
    const rate = (list: typeof timed) => totals(list).pages / totals(list).seconds;
    const change = (rate(timed.slice(half)) / rate(timed.slice(0, half)) - 1) * 100;
    trend = Math.abs(change) < 2 ? { words: 'Holding steady through this book', tone: 'dim' } : { words: `${Math.abs(change).toFixed(0)}% ${change > 0 ? 'faster' : 'slower'} lately than when you started it`, tone: change > 0 ? 'good' : 'bad' };
  }
  const span = book.total_pages || Math.max(1, ...timed.map((s) => s.end_page ?? 0));
  const points = timed
    .map((s, i) => ({ id: s.id, x: s.end_page != null ? Math.min(1, s.end_page / span) : i / Math.max(1, timed.length - 1), y: 60 / s.pace!, label: `${shortDate(s.date)}, ${(60 / s.pace!).toFixed(2)} pages a minute` }))
    .sort((a, b) => a.x - b.x);

  const target = (day: string) => act((db) => updateBook(db, book.id, { target_date: day }));
  const author = book.author.split(',')[0];
  const pagesLine = !book.total_pages
    ? 'Add the page count'
    : book.shelf === 'current'
      ? `Page ${book.current_page} of ${book.total_pages}`
      : `${meta.pages_estimated ? 'About ' : ''}${book.total_pages} pages`;
  const statusLine = book.shelf === 'current' ? (book.total_pages ? `${percentOf(book.current_page, book.total_pages)}% read` : `Page ${book.current_page}`) : book.shelf === 'read' ? bookStatus(book) : '';

  return (
    <Screen>
      <Stack.Screen options={{ title: '' }} />
      <View style={{ flexDirection: 'row', gap: space.lg }}>
        <Cover book={book} size="xl" />
        <View style={{ flex: 1, gap: space.xs }}>
          <Text variant="title" accessibilityRole="header">
            {book.title}
          </Text>
          <Text variant="label">{book.author}</Text>
          {book.series ? (
            <Text variant="label" color="accent">
              {seriesText(book)}
            </Text>
          ) : null}
          {/* The page line is the way in to your copy's pages and edition. It sits in the header's spare room, so nothing below moves. */}
          <Press
            onPress={() => router.push(`/pages/${book.id}`)}
            accessibilityLabel={`${pagesLine}. Edit the page count or choose your edition`}
            hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
            style={{ minHeight: 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', marginTop: space.xs }}
          >
            <Text variant="label" color={book.total_pages ? 'ink' : 'accent'}>
              {pagesLine}
            </Text>
            <Icon name="pencil" size={12} color={c.accent} />
          </Press>
          {statusLine ? <Text variant="caption">{statusLine}</Text> : null}
          {meta.pages_estimated ? <Text variant="caption">Page count is the catalogue's guess.</Text> : null}
          {meta.rating ? (
            <Text variant="caption">
              Readers rate it {meta.rating.toFixed(1)}
              {meta.ratings_count ? ` (${plural(meta.ratings_count, 'rating')})` : ''}
            </Text>
          ) : null}
        </View>
      </View>

      {book.total_pages ? <PageEdge page={book.current_page} total={book.total_pages} label={`${book.title}: page ${book.current_page} of ${book.total_pages}`} /> : null}

      <View style={{ gap: space.md }}>
        <Stars rating={book.rating} onChange={(rating) => act((db) => updateBook(db, book.id, { rating }))} />
        <Segments label="Shelf" options={SHELVES.map((s) => [s, SHELF_NAMES[s]])} value={book.shelf} onChange={(shelf: Shelf) => act((db) => moveBook(db, book.id, shelf, today))} />
        {live?.bookId === book.id ? (
          <Button kind="primary" icon="timer" title="Return to the timer" onPress={() => router.push('/timer')} />
        ) : book.shelf !== 'read' ? (
          <Button kind="primary" icon="play" title="Start reading" onPress={() => router.push({ pathname: '/start', params: { book: book.id } })} />
        ) : null}
      </View>

      {mine.length ? (
        <Section title="Your time in this book" note={`${plural(mine.length, 'session')}, ${plural(t.pages, 'page')}`}>
          <Figures
            items={[
              { label: 'Time read', value: t.seconds ? duration(t.seconds) : '-' },
              { label: 'Seconds a page', value: paceText(pace) },
              { label: byWords ? 'To finish, by words' : 'Time to finish', value: book.finished || left === 0 ? 'Done' : byWords ? duration(byWords.seconds) : pace && left ? duration(left * pace) : '-' },
            ]}
          />
          {bookWpm || byWords ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Text variant="caption" style={{ flexShrink: 1 }}>
                {byWords
                  ? `${plural(byWords.words, 'word')} left at about ${Math.round(byWords.wpm)} words a minute.`
                  : `About ${Math.round(bookWpm!)} words a minute in this book.`}
              </Text>
              <Beta />
            </View>
          ) : null}
          {byWords ? null : (
            <Text variant="caption">
              {book.finished
                ? `Finished ${longDate(book.finished)}.`
                : pace && left
                  ? `${plural(left, 'page')} left at your pace in this book.`
                  : !book.total_pages
                    ? 'Add the page count for an estimate.'
                    : 'A timed session unlocks the estimate.'}
            </Text>
          )}
        </Section>
      ) : null}

      {f ? (
        <Section title="Finish line">
          {byWords ? (
            <View style={{ gap: space.xs }}>
              <Text>
                {plural(f.left, 'page')} left, about {duration(byWords.seconds)} at {Math.round(byWords.wpm)} words a minute.
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Text variant="caption" style={{ flexShrink: 1 }}>
                  Worked out in words, from {scanText(scan!).replace('~', 'about ')}.
                </Text>
                <Beta />
              </View>
            </View>
          ) : (
            <Text>
              {plural(f.left, 'page')} left{f.seconds ? `, about ${duration(f.seconds)} at ${paceFor(lib, book.id)!.toFixed(1)} s/page` : ''}.
            </Text>
          )}
          {f.nights && book.shelf === 'current' ? <Text color="dim">{forecastLine(f)}</Text> : null}
          {!f.nights ? <Text color="dim">A finish date appears after your first session.</Text> : null}
          {book.target_date ? (
            <>
              <DateField label="Finish by" value={book.target_date} min={today} onChange={target} />
              <Text color={plan?.overdue ? 'bad' : 'dim'}>{plan?.overdue ? 'That date has passed.' : `${plan?.perDay} pages a day gets you there.`}</Text>
              <Button kind="text" title="Remove the target date" onPress={() => target('')} style={{ alignSelf: 'flex-start' }} />
            </>
          ) : (
            <View style={{ gap: space.xs }}>
              <Text variant="label">Set a target</Text>
              <Chips options={[['7', '1 week'], ['14', '2 weeks'], ['30', '1 month'], ['60', '2 months']]} value={null} onChange={(n) => target(addDays(today, Number(n)))} />
            </View>
          )}
        </Section>
      ) : null}

      {trend ? (
        <Section title={trend.words} note="Pages a minute, by how far in you were. Higher is faster.">
          <LineChart points={points} average={totals(timed).pages / (totals(timed).seconds / 60)} selected={pick} onSelect={setPick} edges={['Start', 'Halfway', 'End']} label="Speed through the book" />
          <SessionPoint id={pick} />
        </Section>
      ) : null}

      {mine.length ? (
        <Section title="Sessions">
          <View>
            {[...mine]
              .reverse()
              .slice(0, all ? mine.length : 4)
              .map((s) => (
                <Row key={s.id} onPress={() => router.push(`/session/${s.id}`)} label={`${shortDate(s.date)}, ${s.pages} pages${s.seconds ? ` in ${clock(s.seconds)}` : ''}`} chevron>
                  <Text>
                    {shortDate(s.date)}
                    {s.start_page != null ? `, p. ${s.start_page} to ${s.end_page}` : `, ${plural(s.pages, 'page')}`}
                  </Text>
                  <Text variant="caption">{s.pace ? `${clock(s.seconds!)}, ${s.pace.toFixed(1)} s/page` : 'Logged by hand'}</Text>
                </Row>
              ))}
          </View>
          {mine.length > 4 && !all ? <Button kind="text" title={`All ${mine.length} sessions`} onPress={() => setAll(true)} /> : null}
        </Section>
      ) : null}

      <Section title="Notes and quotes" action={<Button kind="text" icon="note" title="Add" accessibilityLabel="Add a note or quote" onPress={() => router.push({ pathname: '/note', params: { book: book.id, page: book.current_page ? String(book.current_page) : '' } })} />}>
        {notes.length ? (
          <View>
            {notes.map((n) => (
              <NoteRow key={n.id} note={n} />
            ))}
          </View>
        ) : (
          <Text color="dim">Nothing kept from this one yet.</Text>
        )}
      </Section>

      {meta.description || meta.subjects?.length ? (
        <Section title="About">
          {meta.description ? (
            <>
              <Text numberOfLines={more ? undefined : 6}>{meta.description}</Text>
              {meta.description.length > 260 ? <Button kind="text" title={more ? 'Show less' : 'Read more'} onPress={() => setMore(!more)} style={{ alignSelf: 'flex-start' }} /> : null}
            </>
          ) : null}
          <Text variant="caption">{[meta.year ? `First published ${meta.year}` : '', meta.publisher, meta.isbn ? `ISBN ${meta.isbn}` : ''].filter(Boolean).join(', ')}</Text>
          {meta.subjects?.length ? <Chips options={meta.subjects.slice(0, 8).map((s) => [s, s])} value={null} onChange={(subject) => router.push({ pathname: '/discover', params: { subject } })} /> : null}
        </Section>
      ) : null}

      {related.length ? (
        <Section title={book.series && related.some((x) => x.series?.name === book.series!.name) ? `More of ${book.series.name} on your shelves` : `More by ${author} on your shelves`}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
            {related.map((x) => (
              <Press key={x.id} accessibilityLabel={`${x.title}${x.series?.position ? `, book ${x.series.position}` : ''}`} onPress={() => router.push(`/book/${x.id}`)} style={{ width: 96, gap: space.xs, alignItems: 'center' }}>
                <Cover book={x} size="l" />
                <Text variant="caption" numberOfLines={2} center>
                  {x.series?.position ? `#${x.series.position} ` : ''}
                  {x.title}
                </Text>
              </Press>
            ))}
          </ScrollView>
        </Section>
      ) : null}

      <Section>
        {meta.author_keys?.[0] ? <Button icon="search" title={`Find more by ${author}`} onPress={() => router.push({ pathname: '/discover', params: { author: meta.author_keys![0], name: author } })} /> : null}
        {scan ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text variant="caption" style={{ flexShrink: 1 }}>
              {scanText(scan)}, measured {shortDate(scan.at)}.
            </Text>
            <Beta />
          </View>
        ) : null}
        {canMeasure() ? <Button icon="text" title={scan ? 'Measure again' : 'Scan pages to measure this book'} onPress={() => router.push(`/measure/${book.id}`)} /> : null}
        <Button title="Edit details" onPress={() => router.push(`/edit-book/${book.id}`)} />
        <Button title={meta.work ? 'Change edition and cover' : 'Find cover and details'} onPress={() => router.push(`/edition/${book.id}`)} />
        {!mine.length ? (
          <Button
            kind="danger"
            title="Remove this book"
            onPress={() =>
              confirmDestructive('Remove this book?', notes.length ? `${book.title} and its ${plural(notes.length, 'note')} will be removed.` : `${book.title} will be removed.`, 'Remove book', () => {
                router.back();
                act((db) => deleteBook(db, book.id));
              })
            }
          />
        ) : null}
      </Section>
    </Screen>
  );
}
