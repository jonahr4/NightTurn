// The Goals page, opened from the Goals pill on Progress (and from Settings). It fills the screen:
// a pile of books you drag to pick the yearly goal (with a tick for every book), what that goal
// asks of you each night, then the year so far, tonight's pages and the past year you compare with.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field } from '../components/controls';
import { readWhole } from '../components/forms';
import { Icon } from '../components/Icon';
import { BookStack, STACK_MAX } from '../components/BookStack';
import { IconButton } from '../components/controls';
import { Meter, Panel } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useAttempt, useToday } from '../hooks';
import { setBenchmark, setGoals } from '../lib/db/write';
import { plural } from '../lib/format';
import { yearPace } from '../lib/goals';
import { haptic } from '../lib/haptics';
import { goalStatus } from '../lib/insights';
import { averagePace } from '../lib/stats';
import { act, useLib } from '../lib/store';
import { activeBenchmark, comeback } from '../lib/trends';
import { radius, space, useColors } from '../theme';
import { GoalPace } from './progress/GoalParts';

const PRESETS = [12, 24, 30, 52];

export default function Goals() {
  const lib = useLib();
  const today = useToday();
  const c = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ edit?: string }>();
  const year = today.slice(0, 4);
  const goals = lib.settings.goals;
  const mark = activeBenchmark(lib);
  const pace = yearPace(lib, today);
  const status = goalStatus(lib, today);
  const data = comeback(lib, today);
  const usual = averagePace(lib.sessions);
  const [open, setOpen] = useState(params.edit === '1');
  useEffect(() => {
    if (params.edit === '1') setOpen(true);
  }, [params.edit]);

  // The pile: what the finger says, before it is set.
  const [draft, setDraft] = useState(goals.books_year || 12);
  const [dragging, setDragging] = useState(false);
  const [settle, setSettle] = useState(0);
  const changed = draft !== goals.books_year;
  const ahead = useMemo(() => yearPace({ ...lib, settings: { ...lib.settings, goals: { ...goals, books_year: draft } } }, today), [lib, goals, draft, today]);
  const days = Math.max(1, Math.round(365 / Math.max(1, draft)));
  const set = () => {
    act((db) => setGoals(db, draft, goals.pages_day));
    haptic.record();
    setSettle((n) => n + 1);
  };
  const press = useSharedValue(0);
  const button = useAnimatedStyle(() => ({ transform: [{ scale: 1 + press.value * 0.03 }] }));

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.side, paddingTop: Math.max(insets.top, space.xl), paddingBottom: space.sm }}>
        <View style={{ flex: 1 }}>
          <Text variant="label" color="accent">
            Goals
          </Text>
          <Text variant="title" accessibilityRole="header">
            How many books in {year}?
          </Text>
        </View>
        <IconButton icon="close" label="Close" filled onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>

      <ScrollView scrollEnabled={!dragging} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ paddingHorizontal: space.side, paddingBottom: insets.bottom + space.xxl, gap: space.xl }}>
        <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'stretch' }}>
          <View style={{ flex: 1, justifyContent: 'space-between', gap: space.lg }}>
            <View style={{ gap: space.xs }}>
              <Text variant="timer" accessibilityLiveRegion="polite" style={{ fontSize: 72, lineHeight: 80 }}>
                {draft}
              </Text>
              <Text variant="heading">{draft === 1 ? 'book' : draft === 0 ? 'no goal' : 'books'}</Text>
              {draft ? <Text variant="caption">About one every {days} {days === 1 ? 'day' : 'days'}.</Text> : <Text variant="caption">Slide up the pile to pick a number.</Text>}
            </View>
            {ahead && draft ? (
              <View style={{ gap: space.xs }}>
                <Text variant="label" color="accent">
                  {ahead.left ? `${ahead.pagesNight} pages a night` : 'Already there'}
                </Text>
                <Text variant="caption">{ahead.left ? `From tonight, ${ahead.left} to go in ${plural(ahead.nightsLeft, 'night')}.` : `${ahead.done} done already this year.`}</Text>
              </View>
            ) : null}
            <View style={{ gap: space.sm }}>
              {PRESETS.map((n) => (
                <Press
                  key={n}
                  accessibilityState={{ selected: draft === n }}
                  accessibilityLabel={`${n} books`}
                  onPress={() => {
                    haptic.tap();
                    setDraft(n);
                  }}
                  style={{ borderWidth: 1, borderColor: draft === n ? c.accent : c.line, borderRadius: radius.control, paddingHorizontal: space.md, minHeight: 40 }}
                >
                  <Text variant="label" color={draft === n ? 'accent' : 'ink'}>
                    {n} books{n === 12 ? ', one a month' : n === 52 ? ', one a week' : ''}
                  </Text>
                </Press>
              ))}
            </View>
          </View>
          <View style={{ width: 150 }}>
            <BookStack value={Math.min(draft, STACK_MAX)} onChange={setDraft} onDragging={setDragging} settle={settle} height={340} label={`Books to read in ${year}`} />
          </View>
        </View>

        <Animated.View style={button}>
          <Button
            kind="primary"
            title={!changed ? (goals.books_year ? 'Goal set' : 'Slide to pick a goal') : draft === 0 ? 'Clear the goal' : goals.books_year ? `Change goal to ${draft} books` : `Set a goal of ${draft} books`}
            onPress={() => {
              if (!changed) return;
              press.value = withSequence(withSpring(1, { stiffness: 500, damping: 12 }), withSpring(0));
              set();
            }}
          />
        </Animated.View>

        {pace ? (
          <Animated.View entering={FadeInDown.reduceMotion(ReduceMotion.System)} style={{ gap: space.sm }}>
            <Text variant="label" color="accent">
              {year} so far
            </Text>
            <Text variant="title">{pace.status === 'done' ? `Goal reached: ${pace.done} of ${pace.goal} books` : `${pace.done} of ${pace.goal} books`}</Text>
            <GoalPace style={{ backgroundColor: c.bg }} pace={pace} minutes={data.length && usual ? Math.round((pace.pagesNight * usual) / 60) : null} />
          </Animated.View>
        ) : null}

        {status.pages ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label" color="accent">
              Pages a night
            </Text>
            <Text variant="heading">
              {status.pages.done} of {status.pages.goal} pages tonight
            </Text>
            <Meter value={status.pages.done} max={status.pages.goal} label="Pages a night goal" />
            <Text variant="caption">Reached on {status.pages.hit} of the last 7 nights.</Text>
          </View>
        ) : null}

        {mark ? (
          <View style={{ gap: space.sm }}>
            <Text variant="label" color="accent">
              Reading like {mark.year}
            </Text>
            <Panel style={{ backgroundColor: c.bg }}>
              <Text>
                You read {plural(mark.books, 'book')} in {mark.year}.{' '}
                {data.pagesNight && data.finished.length < mark.books ? (
                  <>
                    Matching it takes about <Text weight="700">{data.pagesNight} pages</Text>
                    {data.minutesNight ? (
                      <>
                        , or <Text weight="700">{data.minutesNight} minutes</Text>,
                      </>
                    ) : null}{' '}
                    a night.
                  </>
                ) : data.finished.length >= mark.books ? (
                  `${year} has already matched it.`
                ) : null}
              </Text>
              {data.pagesNight && data.finished.length < mark.books ? (
                <Text variant="caption">
                  Estimated from {data.length}-page books{data.minutesNight ? ' at your usual pace' : ''}.
                </Text>
              ) : null}
            </Panel>
          </View>
        ) : null}

        <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: space.sm }}>
          <Press
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            accessibilityLabel="Options"
            onPress={() => {
              haptic.select();
              setOpen(!open);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 }}
          >
            <View style={{ flex: 1 }}>
              <Text weight="600">Options</Text>
              <Text variant="caption">{summary(goals, mark)}</Text>
            </View>
            <Icon name={open ? 'down' : 'chevron'} size={16} color={c.dim} />
          </Press>
          {open ? <Options year={year} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

function summary(goals: { books_year: number; pages_day: number }, mark: { year: number; books: number } | null) {
  const parts = [goals.books_year ? `${goals.books_year} books a year` : '', goals.pages_day ? `${goals.pages_day} pages a night` : '', mark ? `comparing with ${mark.year}` : ''].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Set a books a year or pages a night goal, and a past year to match.';
}

/** The goals and the past year to match, set in one place and saved together. */
function Options({ year }: { year: string }) {
  const lib = useLib();
  const goals = lib.settings.goals;
  const mark = activeBenchmark(lib);
  const router = useRouter();
  const { error, attempt } = useAttempt();
  const [books, setBooks] = useState(goals.books_year ? String(goals.books_year) : '');
  const [pages, setPages] = useState(goals.pages_day ? String(goals.pages_day) : '');
  const [pastYear, setPastYear] = useState(mark ? String(mark.year) : '');
  const [pastBooks, setPastBooks] = useState(mark ? String(mark.books) : '');
  const [saved, setSaved] = useState(false);
  const save = () =>
    attempt(() => {
      const y = readWhole(pastYear, 'Year');
      const n = readWhole(pastBooks, 'Books that year');
      if (!y !== !n) throw new Error('For a past year, fill in both the year and its books, or leave both empty.');
      const b = readWhole(books, 'Books');
      const p = readWhole(pages, 'Pages');
      act((db) => {
        setGoals(db, b, p);
        if (y) setBenchmark(db, y, n);
        else if (mark) setBenchmark(db, mark.year, 0);
      });
      haptic.tap();
      setSaved(true);
      router.setParams({ edit: undefined });
    });
  const edit = (set: (v: string) => void) => (v: string) => {
    set(v);
    setSaved(false);
  };
  return (
    <View style={{ gap: space.lg, paddingBottom: space.lg }}>
      <Text variant="caption">Leave a box empty for no goal. Books above {STACK_MAX} are set here.</Text>
      <Field label={`Books to finish in ${year}`} value={books} onChangeText={edit(setBooks)} keyboardType="number-pad" placeholder="e.g. 12" />
      <Field label="Pages a night" value={pages} onChangeText={edit(setPages)} keyboardType="number-pad" placeholder="e.g. 20" />
      <View style={{ gap: space.sm }}>
        <Text variant="label">A past year to match (optional)</Text>
        <Text variant="caption">If there is a year you read a lot, the Books view measures against it.</Text>
        <Field label="Year" value={pastYear} onChangeText={edit(setPastYear)} keyboardType="number-pad" placeholder="e.g. 2020" />
        <Field label="Books you read that year" value={pastBooks} onChangeText={edit(setPastBooks)} keyboardType="number-pad" placeholder="e.g. 50" />
      </View>
      {error ? <Text color="bad">{error}</Text> : null}
      <Button kind="primary" title={saved ? 'Saved' : 'Save goals'} onPress={save} />
    </View>
  );
}
