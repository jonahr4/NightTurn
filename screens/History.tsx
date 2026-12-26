import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { Button, Field, IconButton, Segments } from '../components/controls';
import { Cover } from '../components/Cover';
import { Empty, Panel, Row, useSidePad } from '../components/layout';
import { PageTitle, TopBar } from '../components/Masthead';
import { NoteRow } from '../components/NoteRow';
import { Text } from '../components/Text';
import { ThumbBar, useThumbRoom } from '../components/ThumbBar';
import { monthName, weekdayName } from '../lib/dates';
import { clock, duration, PACE_UNIT, paceText, percentOf, plural } from '../lib/format';
import { outliers } from '../lib/outliers';
import { useLib } from '../lib/store';
import { averagePace, totals } from '../lib/stats';
import type { Book, Note, Session } from '../lib/types';
import { space, useColors } from '../theme';

/** The empty space above the digits inside the date figure's 36 point line (7.1 in the iPhone's serif). */
const DATE_LEADING = 7;

type Item = { type: 'month'; key: string; name: string; sum: string } | { type: 'session'; session: Session; book?: Book; hasNote: boolean };

/** A session in the log: its date, its book's cover (as on the book's Books row), what was read, and the pace. */
export const SessionRow = memo(function SessionRow({ session: s, book, hasNote, average, onPress }: { session: Session; book?: Book; hasNote: boolean; average: number | null; onPress: (id: string) => void }) {
  const range =
    s.start_page != null && s.end_page != null
      ? `p. ${s.start_page} to ${s.end_page}${book?.total_pages ? ` (${percentOf(s.start_page, book.total_pages)} to ${percentOf(s.end_page, book.total_pages)}%)` : ''}`
      : 'Page range not recorded';
  const summary = `${plural(s.pages, 'page')}${s.seconds ? ` in ${clock(s.seconds)}` : ', logged by hand'}${hasNote ? ', has a note' : ''}`;
  const speed = s.pace && average ? (s.pace <= average ? 'good' : 'bad') : undefined;
  return (
    <Row
      onPress={() => onPress(s.id)}
      label={`${weekdayName(s.date)} ${monthName(s.date)} ${Number(s.date.slice(8))}. ${book?.title}. ${summary}${s.pace ? `. ${paceText(s.pace)} seconds a page, ${speed === 'good' ? 'faster' : 'slower'} than usual` : ''}`}
      style={{ alignItems: 'flex-start' }}
      leading={
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
          {/* Lifted so the digits, not the empty top of their line, start level with the cover. */}
          <View style={{ width: 44, alignItems: 'center', marginTop: -DATE_LEADING }}>
            <Text variant="figure">{Number(s.date.slice(8))}</Text>
            <Text variant="caption">{weekdayName(s.date).slice(0, 3)}</Text>
          </View>
          <Cover book={book ?? { title: 'Unknown book', cover: '' }} size="m" />
        </View>
      }
      trailing={
        s.pace ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="heading" color={speed ?? 'ink'}>
              {paceText(s.pace)}
            </Text>
            <Text variant="caption">{PACE_UNIT}</Text>
          </View>
        ) : null
      }
    >
      <Text variant="heading" numberOfLines={2}>
        {book?.title ?? 'Unknown book'}
      </Text>
      <Text variant="caption">{range}</Text>
      <Text variant="caption">{summary}</Text>
    </Row>
  );
});

/** The "looks off" card. Dismissing shrinks it toward the corner, where a small circle takes its place. */
function OddCard({ odd, closing, onClose, onGone }: { odd: ReturnType<typeof outliers>; closing: boolean; onClose: () => void; onGone: () => void }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const p = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - 0.4 * p.value,
    transform: [{ translateX: p.value * (width / 2 - 40) }, { translateY: p.value * -150 }, { scale: 1 - 0.94 * p.value }],
  }));
  useEffect(() => {
    if (closing) p.value = withTiming(1, { duration: 320, reduceMotion: ReduceMotion.System }, (done) => done && runOnJS(onGone)());
  }, [closing, p, onGone]);
  const one = odd.length === 1;
  return (
    <Animated.View entering={ZoomIn.duration(220).reduceMotion(ReduceMotion.System)}>
      <Animated.View style={style}>
      <Panel style={{ marginTop: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
          <Text variant="heading" style={{ flexShrink: 1 }}>
            {one ? 'One session looks off' : `${odd.length} sessions look off`}
          </Text>
          <IconButton icon="close" label="Dismiss. Find this again in the corner" onPress={onClose} />
        </View>
        {one ? (
          <Text variant="heading" color="accent">
            {odd[0].metric}
          </Text>
        ) : null}
        <Text variant="caption">Far from your usual pace or length, or a lap tapped twice. Worth a look so your numbers stay true.</Text>
        <Button kind="primary" title={one ? 'Check it' : 'Check them'} onPress={() => router.push('/audit')} />
      </Panel>
      </Animated.View>
    </Animated.View>
  );
}

export default function History() {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const room = useThumbRoom();
  const [view, setView] = useState<'sessions' | 'notes'>('sessions');
  const [query, setQuery] = useState('');
  const average = averagePace(lib.sessions);
  const odd = useMemo(() => outliers(lib.sessions, lib.settings.outliers_ok), [lib]);
  // The card, shrinking into the corner, or just the corner circle. Back to the card on relaunch.
  const [card, setCard] = useState<'open' | 'closing' | 'corner'>('open');
  const gone = useCallback(() => setCard('corner'), []);

  const items = useMemo(() => {
    const books = new Map(lib.books.map((b) => [b.id, b]));
    const noted = new Set(lib.notes.map((n) => n.session_id));
    const sorted = [...lib.sessions].sort((a, b) => b.date.localeCompare(a.date) || b.at.localeCompare(a.at));
    const out: Item[] = [];
    let month = '';
    for (const s of sorted) {
      const key = s.date.slice(0, 7);
      if (key !== month) {
        month = key;
        const t = totals(sorted.filter((x) => x.date.startsWith(key)));
        out.push({ type: 'month', key, name: `${monthName(s.date)} ${s.date.slice(0, 4)}`, sum: `${plural(t.pages, 'page')}, ${duration(t.seconds)}` });
      }
      out.push({ type: 'session', session: s, book: books.get(s.book_id), hasNote: noted.has(s.id) });
    }
    return out;
  }, [lib]);

  const notes = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const title = (n: Note) => lib.books.find((b) => b.id === n.book_id)?.title ?? '';
    return [...lib.notes]
      .reverse()
      .map((note) => ({ note, title: title(note) }))
      .filter((n) => !needle || `${n.note.text} ${n.title}`.toLowerCase().includes(needle));
  }, [lib, query]);

  const open = useCallback((id: string) => router.push(`/session/${id}`), [router]);
  const add = () => router.push(view === 'notes' ? '/note' : '/log');
  const side = useSidePad();
  const pad = { paddingHorizontal: side, paddingTop: space.xl, paddingBottom: space.xl + room };
  const masthead = <PageTitle label={view === 'sessions' ? plural(lib.sessions.length, 'session') : plural(lib.notes.length, 'note')} title="History" />;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar
        extra={
          odd.length && card === 'corner' ? (
            <Animated.View entering={ZoomIn.duration(200).reduceMotion(ReduceMotion.System)}>
              <IconButton icon="alert" label={odd.length === 1 ? 'One session looks off. Show it' : `${odd.length} sessions look off. Show them`} filled color={c.accent} size={16} onPress={() => setCard('open')} />
            </Animated.View>
          ) : null
        }
      />
      {view === 'sessions' ? (
        <FlashList
          data={items}
          keyExtractor={(i) => (i.type === 'month' ? i.key : i.session.id)}
          getItemType={(i) => i.type}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={pad}
          renderItem={({ item }) =>
            item.type === 'month' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: space.lg, paddingBottom: space.xs }}>
                <Text variant="title" accessibilityRole="header">
                  {item.name}
                </Text>
                <Text variant="caption">{item.sum}</Text>
              </View>
            ) : (
              <SessionRow session={item.session} book={item.book} hasNote={item.hasNote} average={average} onPress={open} />
            )
          }
          ListHeaderComponent={
            <View style={{ paddingBottom: space.sm }}>
              {masthead}
              {odd.length && card !== 'corner' ? <OddCard odd={odd} closing={card === 'closing'} onClose={() => setCard('closing')} onGone={gone} /> : null}
            </View>
          }
          ListEmptyComponent={<Empty title="Nothing written yet" body="Your first session starts the page." />}
        />
      ) : (
        <FlashList
          data={notes}
          keyExtractor={(n) => n.note.id}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={pad}
          ListHeaderComponent={
            <View style={{ gap: space.md, paddingBottom: space.sm }}>
              {masthead}
              {lib.notes.length > 5 ? <Field label="Search your notes" value={query} onChangeText={setQuery} clearButtonMode="while-editing" /> : null}
            </View>
          }
          renderItem={({ item }) => <NoteRow note={item.note} bookTitle={item.title} />}
          ListEmptyComponent={
            query ? <Empty title="No note matches that" /> : <Empty title="Your margins are empty" body="Keep a line worth rereading, or what you would have scribbled beside it. The plus below, the timer and every book page can add one." />
          }
        />
      )}
      <ThumbBar action={{ icon: 'plus', label: view === 'notes' ? 'Add a note or quote' : 'Log pages by hand', onPress: add }}>
        <Segments label="History view" options={[['sessions', `Sessions ${lib.sessions.length}`], ['notes', `Notes ${lib.notes.length}`]]} value={view} onChange={setView} />
      </ThumbBar>
    </View>
  );
}
