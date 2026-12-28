import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { BadgeRow, cellOfEarned, cellOfTile } from '../components/Badges';
import { bookStatus, seriesText } from '../components/BookRow';
import { LineChart } from '../components/charts';
import { Button, Segments, Stars } from '../components/controls';
import { TagLinks } from '../components/Menu';
import { Cover } from '../components/Cover';
import { PageEdge } from '../components/PageEdge';
import { Empty, Figures, Row, Screen, Section } from '../components/layout';
import { openBrowserAsync } from 'expo-web-browser';
import { goodreadsUrl } from '../lib/google';
import { NoteRow } from '../components/NoteRow';
import { leftRule } from '../components/rule';
import { Icon } from '../components/Icon';
import { Press } from '../components/Press';
import { SessionPoint } from '../components/SessionPoint';
import { Text } from '../components/Text';
import { useToday } from '../hooks';
import { badgesOnBook, badgeTile } from '../lib/badges';
import { bookKey } from '../lib/csv';
import { longDate, shortDate } from '../lib/dates';
import { moveBook, starBook, updateBook } from '../lib/db/write';
import { haptic } from '../lib/haptics';
import { REMOVE_LABEL } from '../lib/remove';
import { confirmRemove } from '../components/BookActions';
import { clock, duration, paceText, paceWithUnit, percentOf, plural } from '../lib/format';
import { forecast, forecastLine, paceFor } from '../lib/insights';
import { act, useLib, useLive } from '../lib/store';
import { averagePace, totals } from '../lib/stats';
import { SHELF_NAMES, SHELVES, type Shelf } from '../lib/types';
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
  // Removed (here, from Edit details on top of this page, or on another device): leave the page
  // once it is in front, instead of showing an empty one.
  const had = useRef(false);
  if (book) had.current = true;
  const gone = !book && had.current;
  useFocusEffect(
    useCallback(() => {
      if (gone && router.canGoBack()) router.back();
    }, [gone, router]),
  );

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
  const notes = lib.notes.filter((n) => n.book_id === book.id).sort((a, b) => (a.page ?? 1e9) - (b.page ?? 1e9) || a.at.localeCompare(b.at));
  const meta = book.meta ?? {};
  const related = lib.books
    .filter((x) => x.id !== book.id && ((book.series && x.series?.name === book.series.name) || (book.author && bookKey(x.author, '') === bookKey(book.author, ''))))
    .sort((a, b) => (a.series?.position || 99) - (b.series?.position || 99));
  const left = book.total_pages ? Math.max(0, book.total_pages - book.current_page) : null;
  // The badges this book earned, newest first; while it is on the go, its own finish page comes last, part-filled.
  const won = badgesOnBook(lib, book.id);
  const toCome = book.shelf === 'current' && mine.length ? badgeTile(lib, `finished-${book.id}`, today) : null;
  const badgeCells = [...won.map(cellOfEarned), ...(toCome && !toCome.earned ? [cellOfTile(toCome)] : [])];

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

  const author = book.author.split(',')[0];
  // The author's books, in Discover. Needs their Open Library key, which a book added by hand may not have.
  const authorKey = meta.author_keys?.[0];
  const openAuthor = () => router.push({ pathname: '/discover', params: { author: authorKey, name: author } });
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
          {authorKey ? (
            <Press
              accessibilityRole="link"
              accessibilityLabel={`More books by ${author}`}
              onPress={openAuthor}
              hitSlop={{ top: 12, bottom: 4, left: 8, right: 8 }}
              style={{ minHeight: 0, minWidth: 0, alignSelf: 'flex-start' }}
            >
              {/* The same colour as before; the tap is the only change. */}
              <Text variant="label">{book.author}</Text>
            </Press>
          ) : (
            <Text variant="label">{book.author}</Text>
          )}
          {book.series ? (
            <Text variant="label" color="accent">
              {seriesText(book)}
            </Text>
          ) : null}
          {/* The page line is the way in to your copy's pages and edition. It sits in the header's spare room, so nothing below moves. Right under a tappable author, its touch area stops short of the name. */}
          <Press
            onPress={() => router.push(`/pages/${book.id}`)}
            accessibilityLabel={`${pagesLine}. Edit the page count or choose your edition`}
            hitSlop={{ top: authorKey && !book.series ? space.xs : 12, bottom: 12, left: 8, right: 8 }}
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
              {meta.ratings_count ? ` (${plural(meta.ratings_count, 'rating')} on ${meta.rating_source ?? 'Open Library'})` : ''}
            </Text>
          ) : null}
          {/* A favourite, said in words so it is not mistaken for the rating stars below. */}
          <Press
            onPress={() => {
              act((db) => starBook(db, book.id, !meta.starred));
              haptic.tap();
            }}
            accessibilityLabel={meta.starred ? `Remove the star from ${book.title}` : `Star ${book.title}`}
            accessibilityState={{ selected: !!meta.starred }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', justifyContent: 'flex-start' }}
          >
            <Icon name={meta.starred ? 'star' : 'starOutline'} size={16} color={c.accent} />
            <Text variant="label" color={meta.starred ? 'ink' : 'accent'}>
              {meta.starred ? 'Starred' : 'Star this book'}
            </Text>
          </Press>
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
              { label: 'Time to finish', value: book.finished || left === 0 ? 'Done' : pace && left ? duration(left * pace) : '-' },
            ]}
          />
          <Text variant="caption">
            {book.finished
              ? `Finished ${longDate(book.finished)}.`
              : pace && left
                ? `${plural(left, 'page')} left at your pace in this book.`
                : !book.total_pages
                  ? 'Add the page count for an estimate.'
                  : 'A timed session unlocks the estimate.'}
          </Text>
        </Section>
      ) : null}

      {badgeCells.length ? (
        <Section
          title={won.length ? `${plural(won.length, 'badge')} earned on this book` : 'Badges'}
          note={won.length ? 'Tap one for the night and the story.' : 'None from this book yet. Finishing it earns its own page.'}
          action={<Button kind="text" title="All" accessibilityLabel="All badges" onPress={() => router.push('/badges')} />}
        >
          <BadgeRow cells={badgeCells} size={70} />
        </Section>
      ) : null}

      {f ? (
        <Section title="Finish line">
          <Text>
            {plural(f.left, 'page')} left{f.seconds ? `, about ${duration(f.seconds)} at ${paceWithUnit(paceFor(lib, book.id))}` : ''}.
          </Text>
          {f.nights && book.shelf === 'current' ? <Text color="dim">{forecastLine(f)}</Text> : null}
          {!f.nights ? <Text color="dim">A finish date appears after your first session.</Text> : null}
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
                  {/* The same accent rule as a History session, so each one reads as its own block. */}
                  <View style={leftRule(c)}>
                  <Text>
                    {shortDate(s.date)}
                    {s.start_page != null ? `, p. ${s.start_page} to ${s.end_page}` : `, ${plural(s.pages, 'page')}`}
                  </Text>
                  <Text variant="caption">{s.pace ? `${clock(s.seconds!)}, ${paceWithUnit(s.pace)}` : 'Logged by hand'}</Text>
                  </View>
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
          {meta.subjects?.length ? <TagLinks label="Subjects" tags={meta.subjects.slice(0, 8)} onPress={(subject) => router.push({ pathname: '/discover', params: { subject } })} /> : null}
        </Section>
      ) : null}

      <View>
        <Row onPress={() => openBrowserAsync(goodreadsUrl({ isbn: meta.isbn, title: book.title, author: book.author }))} label="Read reviews on Goodreads, opens in the browser" chevron>
          <Text>Read reviews on Goodreads</Text>
          <Text variant="caption">{meta.isbn ? 'Opens your edition' : 'Opens a search for this book'}</Text>
        </Row>
      </View>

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
        {authorKey ? <Button icon="search" title={`Find more by ${author}`} onPress={openAuthor} /> : null}
        <Button title="Edit details" onPress={() => router.push(`/edit-book/${book.id}`)} />
        <Button title={meta.work ? 'Change edition and cover' : 'Find cover and details'} onPress={() => router.push(`/edition/${book.id}`)} />
        {/* The same remove as Edit details and the long press on Books: it works on a book you have read too, and says what goes with it. */}
        {live?.bookId !== book.id ? <Button kind="danger" title={REMOVE_LABEL} onPress={() => confirmRemove(book)} /> : null}
      </Section>
    </Screen>
  );
}
