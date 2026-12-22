import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BookCards } from '../components/BookCards';
import { Button, Chips } from '../components/controls';
import { Cover } from '../components/Cover';
import { PageEdge } from '../components/PageEdge';
import { Icon } from '../components/Icon';
import { Empty, Figures, Panel, Row, Screen, Section } from '../components/layout';
import { FADE } from '../components/Fade';
import { Floating } from '../components/ThumbBar';
import { PageTitle, TopBar } from '../components/Masthead';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useNow, useToday } from '../hooks';
import { backupLine, backupName, backupStatus, markBackedUp, snoozeBackup } from '../lib/backup';
import { readCoverData } from '../lib/covers';
import { exportLibrary } from '../lib/db/import';
import { shareText } from '../lib/files';
import { addDays, shortDate, weekdayName } from '../lib/dates';
import { clock, duration, percentOf, plural } from '../lib/format';
import { forecast, insights, quietWeek, type Insight } from '../lib/insights';
import { updateBook } from '../lib/db/write';
import { act, useLib, useLive, useStore } from '../lib/store';
import { averagePace, currentBooks, dayTotals, streaks, targetPlan } from '../lib/stats';
import type { Book } from '../lib/types';
import { sessionMs } from '../lib/timer';
import { space, useColors } from '../theme';

export default function Tonight() {
  const lib = useLib();
  const live = useLive();
  const router = useRouter();
  const c = useColors();
  const today = useToday();
  const [picked, setPicked] = useState(0);
  const [startRoom, setStartRoom] = useState(120);

  const books = currentBooks(lib);
  const book = books[Math.min(picked, books.length - 1)];
  const streak = streaks(lib.sessions, today);
  const todays = dayTotals(lib.sessions, today);
  const pace = averagePace(lib.sessions);
  const plan = book ? targetPlan(book, today) : null;
  const lines = insights(lib, book, today);
  const note = book ? [...lib.notes].reverse().find((n) => n.book_id === book.id) : undefined;
  const size = lib.settings.lap_pages;
  const waiting = lib.books.filter((b) => b.shelf === 'want').slice(0, 3);
  const backup = backupStatus(lib.sessions, lib.settings.backup, today);
  const quiet = quietWeek(lib, book, today);
  const finishAround = book && plan?.overdue ? forecast(lib, book, today)?.date : null;
  const setTarget = (day: string) => book && act((db) => updateBook(db, book.id, { target_date: day }));

  const backUp = async () => {
    try {
      await shareText(backupName(today), JSON.stringify(exportLibrary(useStore.getState().lib, readCoverData), null, 2), 'application/json', 'public.json');
      act((db) => markBackedUp(db));
    } catch {
      router.push('/settings');
    }
  };

  const open = (go: Insight['go']) => {
    if (go.to === 'book') router.push(`/book/${go.id}`);
    else if (go.to === 'progress') router.push({ pathname: '/progress', params: { view: go.view } });
    else router.push({ pathname: '/start', params: book ? { book: book.id } : {} });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar />
      <Screen contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingTop: space.xl, paddingBottom: startRoom + space.lg }}>
        <PageTitle label={`${weekdayName(today)}, ${shortDate(today)}`} title="Tonight" />

        {books.length > 1 ? (
          <BookCards items={books} index={Math.min(picked, books.length - 1)} onIndex={setPicked} label={(b) => b.title} render={(b) => <NowReading book={b} pace={pace} />} />
        ) : book ? (
          <NowReading book={book} pace={pace} />
        ) : (
          <Empty title="Nothing on the nightstand" body={waiting.length ? 'Pick one up from your list, or find something new.' : 'Find your next book, or add one you have.'}>
            {waiting.map((b) => (
              <View key={b.id} style={{ alignSelf: 'stretch' }}>
                <Row leading={<Cover book={b} size="s" />} onPress={() => router.push(`/book/${b.id}`)} label={`${b.title} by ${b.author}`} chevron>
                  <Text variant="heading">{b.title}</Text>
                  <Text variant="caption">{b.author}</Text>
                </Row>
              </View>
            ))}
          </Empty>
        )}

        {quiet ? (
          <Section first>
            <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
              <Icon name="moon" size={22} color={c.accent} />
              <View style={{ flex: 1, gap: space.xs }}>
                <Text variant="heading">{quiet.title}</Text>
                <Text color="dim">{quiet.body}</Text>
              </View>
            </View>
          </Section>
        ) : (
          <Section first>
            <Figures
              items={[
                { label: 'Pages today', value: String(todays.pages) },
                { label: 'Time today', value: duration(todays.seconds) },
                { label: streak.current === 1 ? 'Night streak' : 'Nights in a row', value: String(streak.current), tone: streak.current ? 'accent' : undefined },
              ]}
            />
            <Press accessibilityLabel={`Last seven nights, ${plural([0, 1, 2, 3, 4, 5, 6].filter((i) => streak.days.has(addDays(today, -i))).length, 'night')} read. Open the calendar`} onPress={() => router.push({ pathname: '/progress', params: { view: 'habit' } })}>
              <View style={styles.between}>
                {[6, 5, 4, 3, 2, 1, 0].map((i) => {
                  const day = addDays(today, -i);
                  const read = streak.days.has(day);
                  return (
                    <View key={day} style={{ alignItems: 'center', gap: space.xs, minWidth: 28 }}>
                      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: read ? c.accent : c.raised, borderWidth: i === 0 ? 2 : 0, borderColor: i === 0 ? c.ink : undefined }} />
                      <Text variant="caption" allowFontScaling={false}>
                        {weekdayName(day)[0]}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Press>
            <Text variant="caption" center>
              {streak.readToday ? 'Today is counted.' : streak.current ? 'Read tonight to keep your streak.' : 'One session tonight starts a new streak.'}
            </Text>
          </Section>
        )}

        {book && plan && plan.left ? (
          plan.overdue ? (
            <Section title="Your finish date has passed">
              <Text>
                You planned to finish {book.title} by {shortDate(book.target_date)}. {plural(plan.left, 'page')} to go.
              </Text>
              <View style={{ gap: space.sm }}>
                <Text variant="label">Pick a new date</Text>
                <Chips
                  options={[...(finishAround ? [[finishAround, `${shortDate(finishAround)}, your pace`] as [string, string]] : []), [addDays(today, 7), 'In a week'], [addDays(today, 14), 'In 2 weeks'], [addDays(today, 30), 'In a month']]}
                  value={null}
                  onChange={setTarget}
                />
              </View>
              <Button kind="text" title="Remove the date" onPress={() => setTarget('')} style={{ alignSelf: 'flex-start' }} />
            </Section>
          ) : (
            <Section title={`Finish by ${shortDate(book.target_date)}`}>
              <Figures items={[{ label: 'Pages a day', value: String(plan.perDay) }, { label: 'Pages left', value: String(plan.left) }, { label: plan.days === 1 ? 'Day' : 'Days', value: String(plan.days) }]} />
            </Section>
          )
        ) : null}

        {lines.length ? (
          <Section title="Right now">
            <Panel style={{ paddingVertical: space.xs, gap: 0 }}>
              {lines.map((i) => (
                <Row key={i.kind + i.text} onPress={() => open(i.go)} label={`${i.kind}: ${i.text}`} chevron>
                  <Text variant="label" color={i.tone ?? 'dim'}>
                    {i.kind}
                  </Text>
                  <Text>{i.text}</Text>
                </Row>
              ))}
            </Panel>
          </Section>
        ) : null}

        {book && pace ? (
          <Text variant="caption" center>
            Your usual {size} pages take {clock(pace * size)}.
          </Text>
        ) : null}

        {backup.remind ? (
          <Section title="Keep a copy of your reading">
            <Text color="dim">{backupLine(backup)} A backup is one file, kept wherever you choose.</Text>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button icon="share" title="Back up now" onPress={backUp} />
              </View>
              <View style={{ flex: 1 }}>
                <Button kind="text" title="Not now" onPress={() => act((db) => snoozeBackup(db, today))} />
              </View>
            </View>
          </Section>
        ) : null}

        {note && book ? (
          <Section title={note.kind === 'quote' ? 'From your quotes' : 'From your notes'}>
            <Press onPress={() => router.push({ pathname: '/note', params: { id: note.id } })} accessibilityLabel={`Edit ${note.kind}: ${note.text}`}>
              <Panel style={{ borderLeftWidth: 3, borderLeftColor: c.accent, borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }}>
                {note.kind === 'quote' ? (
                  <Text variant="display" color="accent" style={{ lineHeight: 36, height: 28 }} accessibilityElementsHidden importantForAccessibility="no">
                    {'\u201C'}
                  </Text>
                ) : null}
                <Text variant="heading" numberOfLines={6} style={note.kind === 'quote' ? { fontStyle: 'italic' } : undefined}>
                  {note.text}
                </Text>
                <Text variant="caption">
                  {note.page === null ? book.title : `${book.title}, page ${note.page}`}
                </Text>
              </Panel>
            </Press>
          </Section>
        ) : null}
      </Screen>

      {/* Floats over the page, so the page runs under the fade instead of stopping at it. */}
      <Floating fade={FADE} low={START_FADE_LOW} onLayout={setStartRoom}>
        <View style={{ paddingHorizontal: space.side, paddingTop: space.sm, paddingBottom: space.md, width: '100%', maxWidth: 600, alignSelf: 'center' }}>
          {live ? (
            <ReturnToTimer />
          ) : book ? (
            <Button kind="primary" icon="play" title="Start reading" onPress={() => router.push({ pathname: '/start', params: { book: book.id } })} />
          ) : (
            <Button kind="primary" icon={lib.books.length ? 'play' : 'search'} title={lib.books.length ? 'Start reading' : 'Find a book'} onPress={() => router.push(lib.books.length ? '/start' : '/discover')} />
          )}
        </View>
      </Floating>
    </View>
  );
}

/** The book being read: cover, title, how far, and the fore-edge. Tapping it opens the book. */
function NowReading({ book, pace }: { book: Book; pace: number | null }) {
  const router = useRouter();
  const left = Math.max(0, book.total_pages - book.current_page);
  return (
    <Press accessibilityLabel={`${book.title} by ${book.author}. Page ${book.current_page} of ${book.total_pages}. Open book`} onPress={() => router.push(`/book/${book.id}`)} scale={0.985}>
      <Panel>
        <View style={{ flexDirection: 'row', gap: space.lg }}>
          <Cover book={book} size="l" />
          <View style={{ flex: 1, justifyContent: 'space-between', gap: space.sm }}>
            <View>
              <Text variant="title" numberOfLines={3}>
                {book.title}
              </Text>
              <Text variant="label" numberOfLines={1}>
                {book.author}
              </Text>
            </View>
            {book.total_pages ? (
              <Text variant="display" color="accent">
                {percentOf(book.current_page, book.total_pages)}
                <Text variant="title" color="accent">%</Text>
              </Text>
            ) : (
              <Text variant="caption">Add the page count to see progress.</Text>
            )}
          </View>
        </View>
        {book.total_pages ? <PageEdge page={book.current_page} total={book.total_pages} label={`${book.title}: page ${book.current_page} of ${book.total_pages}`} /> : null}
        <View style={styles.between}>
          <Text variant="caption">
            Page{' '}
            <Text variant="label" color="ink" weight="700">
              {book.current_page}
            </Text>
            {book.total_pages ? ` of ${book.total_pages}` : ''}
          </Text>
          {book.total_pages && left ? (
            <Text variant="caption">
              {left} left{pace ? `, about ${duration(left * pace)}` : ''}
            </Text>
          ) : null}
        </View>
      </Panel>
    </Press>
  );
}

function ReturnToTimer() {
  const live = useLive();
  const router = useRouter();
  const c = useColors();
  const now = useNow(!!live?.runningSince, 1000);
  if (!live) return null;
  const elapsed = clock(sessionMs(live, now) / 1000);
  const state = live.runningSince ? 'Timer running' : 'Timer paused';
  return (
    <Press accessibilityLabel={`${state}, ${elapsed}. Return to the timer`} onPress={() => router.push('/timer')} style={[styles.live, { backgroundColor: c.raised, borderColor: c.accent }]}>
      <Icon name={live.runningSince ? 'timer' : 'pause'} color={c.accent} />
      <Text weight="600" style={{ flex: 1 }}>
        {state}
      </Text>
      <Text variant="figure">{elapsed}</Text>
    </Press>
  );
}

/** How far below the top of the Start button's strip the fade ends and the solid page colour begins. */
const START_FADE_LOW = 10;

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  live: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingHorizontal: space.lg, borderRadius: 20, borderWidth: 1 },
});
