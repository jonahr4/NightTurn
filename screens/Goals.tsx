// The Goals page. From the Books view of Progress it is a sheet (rounded corners, X to close); from
// Settings, Reading it is pushed like every other Settings row (slides in from the right, back arrow).
// Same content either way. One screen, no scrolling on a phone: a pile of books you drag to pick the yearly goal, a number you can tap and type, arrows,
// what that goal asks of you each night, and the pages a night goal. The past year to compare with
// lives in Settings, Reading.
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookStack, STACK_MARKS } from '../components/BookStack';
import { Button, IconButton } from '../components/controls';
import { Icon, type IconName } from '../components/Icon';
import { Text } from '../components/Text';
import { useClose, useToday } from '../hooks';
import { setGoals, setPagesGoal } from '../lib/db/write';
import { plural } from '../lib/format';
import { pastGoal, pastGoalLine, stepGoal, stepPages, typedGoal, yearPace } from '../lib/goals';
import { haptic } from '../lib/haptics';
import { goalStatus } from '../lib/insights';
import { act, useLib } from '../lib/store';
import { BOOKS_GOAL_MAX, PAGES_GOAL_MAX } from '../lib/types';
import { space, TARGET, type as typeScale, useColors, useFaces, useLight } from '../theme';

/** Goals pushed from Settings, Reading: the native header gives the title and the back arrow. */
export function SettingsGoals() {
  return <Goals pushed />;
}

export default function Goals({ pushed = false }: { pushed?: boolean }) {
  const lib = useLib();
  const today = useToday();
  const c = useColors();
  const { display } = useFaces();
  const light = useLight();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const year = today.slice(0, 4);
  const goals = lib.settings.goals;
  const status = goalStatus(lib, today);
  const close = useClose();
  // A new year with last year's goal still standing: ask for this year's, starting from that number.
  const past = pastGoal(goals, Number(year));
  const before = past ?? goals.last;

  // What the finger and the arrows say, before it is saved.
  const [draft, setDraft] = useState(goals.books_year || 12);
  const [pages, setPages] = useState(goals.pages_day);
  const [typed, setTyped] = useState('');
  const [over, setOver] = useState(false);
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [settle, setSettle] = useState(0);
  const pagesChanged = pages !== goals.pages_day;
  const booksChanged = !!past || draft !== goals.books_year;
  const changed = booksChanged || pagesChanged;
  const ahead = useMemo(() => yearPace({ ...lib, settings: { ...lib.settings, goals: { ...goals, books_year: draft, year: Number(year) } } }, today), [lib, goals, draft, today, year]);
  const days = Math.max(1, Math.round(365 / Math.max(1, draft)));

  /** Any change that did not come from typing clears what was typed, so the number never goes stale. */
  const pick = (n: number) => {
    setDraft(n);
    setTyped('');
    setOver(false);
    if (editing) Keyboard.dismiss();
  };
  const nudge = (by: number) => {
    const n = stepGoal(draft, by);
    if (n === draft) return haptic.warn();
    if (STACK_MARKS.includes(n)) haptic.tap();
    else haptic.select();
    pick(n);
  };
  const type = (text: string) => {
    const t = typedGoal(text);
    setTyped(text.replace(/[^0-9]/g, ''));
    setOver(t.over);
    if (t.value !== null) setDraft(t.value);
  };
  const save = () => {
    if (!changed) return;
    press.value = withSequence(withSpring(1, { stiffness: 500, damping: 12 }), withSpring(0));
    act((db) => setGoals(db, draft, pages, Number(year)));
    haptic.record();
    setSettle((n) => n + 1);
    setTyped('');
    setOver(false);
    Keyboard.dismiss();
  };
  const savePages = () => {
    act((db) => setPagesGoal(db, pages));
    haptic.record();
  };
  const press = useSharedValue(0);
  const button = useAnimatedStyle(() => ({ transform: [{ scale: 1 + press.value * 0.03 }] }));

  const title = !changed
    ? goals.books_year || goals.pages_day
      ? 'Goals set'
      : 'Pick a goal'
    : !booksChanged
      ? pages
        ? `Set ${pages} pages a night`
        : 'Clear the pages a night goal'
      : pagesChanged
        ? 'Save goals'
        : past
          ? draft
            ? `Set ${plural(draft, 'book')} for ${year}`
            : `No book goal for ${year}`
          : draft === 0
            ? 'Clear the goal'
            : goals.books_year
              ? `Change goal to ${draft} books`
              : `Set a goal of ${draft} books`;

  return (
    <View style={{ flex: 1, backgroundColor: pushed ? c.bg : c.surface }}>
      {pushed ? null : (
        // The same head as every sheet: Close alone on the top row, the title below it.
        <View style={{ gap: space.xs, paddingHorizontal: space.side, paddingTop: space.lg, paddingBottom: space.xs }}>
          <View style={{ alignItems: 'flex-end' }}>
            <IconButton icon="close" label="Close" filled onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
          <View>
            <Text variant="label" color="accent">
              Goals
            </Text>
            <Text variant="title" accessibilityRole="header">
              How many books in {year}?
            </Text>
            {before ? <Text variant="caption">{pastGoalLine(lib, before)}</Text> : null}
          </View>
        </View>
      )}

      {/* Fits a phone without scrolling; it only scrolls when large text needs the room. */}
      <ScrollView
        scrollEnabled={!dragging}
        alwaysBounceVertical={false}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingHorizontal: space.side, paddingTop: pushed ? space.lg : space.sm, paddingBottom: insets.bottom + space.lg, gap: space.lg }}
      >
        {pushed ? (
          <View>
            <Text variant="title" accessibilityRole="header">
              How many books in {year}?
            </Text>
            {before ? <Text variant="caption">{pastGoalLine(lib, before)}</Text> : null}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.lg, alignItems: 'stretch' }}>
          <View style={{ flex: 1, justifyContent: 'space-between', gap: space.lg }}>
            <View style={{ gap: space.xs }}>
              <TextInput
                value={editing ? typed : String(draft)}
                onChangeText={type}
                onFocus={() => {
                  setEditing(true);
                  setTyped('');
                }}
                onBlur={() => {
                  setEditing(false);
                  setTyped('');
                  setOver(false);
                }}
                placeholder={String(draft)}
                placeholderTextColor={c.dim}
                keyboardType="number-pad"
                returnKeyType="done"
                maxLength={3}
                selectionColor={c.accent}
                keyboardAppearance={light ? 'light' : 'dark'}
                maxFontSizeMultiplier={1.15}
                accessibilityLabel={`Books to read in ${year}: ${draft}. Double tap to type a number.`}
                style={[typeScale.timer, { fontFamily: display, fontSize: 72, lineHeight: undefined, height: 84, padding: 0, color: c.ink, alignSelf: 'flex-start', width: 132, borderBottomWidth: 2, borderColor: over ? c.bad : editing ? c.accent : c.line }]}
              />
              <Text variant="heading">{draft === 1 ? 'book' : draft === 0 ? 'no goal' : 'books'}</Text>
              {draft ? <Text variant="caption">About one every {plural(days, 'day')}.</Text> : <Text variant="caption">Slide up the pile to pick a number.</Text>}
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
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <Step icon="down" label="One fewer book" onStep={() => nudge(-1)} disabled={draft <= 0} size={68} />
                <Step icon="up" label="One more book" onStep={() => nudge(1)} disabled={draft >= BOOKS_GOAL_MAX} size={68} />
              </View>
              <Text variant="caption" color={over ? 'bad' : 'dim'} accessibilityLiveRegion="polite">
                {over ? `${BOOKS_GOAL_MAX} is the most the shelf holds.` : `Tap the number to type one, up to ${BOOKS_GOAL_MAX}.`}
              </Text>
            </View>
          </View>
          <View style={{ width: 150 }}>
            <BookStack value={draft} onChange={pick} onDragging={setDragging} settle={settle} height={280} label={`Books to read in ${year}`} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderTopWidth: 1, borderColor: c.line, paddingTop: space.lg }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="600">Pages a night</Text>
            <Text variant="caption">
              {status.pages ? `${status.pages.done} of ${status.pages.goal} tonight. Reached on ${status.pages.hit} of the last 7 nights.` : pages ? 'A nightly target, on Tonight and Habit.' : 'No nightly goal. Optional.'}
            </Text>
          </View>
          <Step icon="down" label="Five fewer pages a night" onStep={() => (pages > 0 ? (haptic.select(), setPages(stepPages(pages, -1))) : haptic.warn())} disabled={pages <= 0} />
          <Text variant="figure" accessibilityLabel={`${pages} pages a night`} style={{ minWidth: 48, textAlign: 'center' }}>
            {pages || '–'}
          </Text>
          <Step icon="up" label="Five more pages a night" onStep={() => (pages < PAGES_GOAL_MAX ? (haptic.select(), setPages(stepPages(pages, 1))) : haptic.warn())} disabled={pages >= PAGES_GOAL_MAX} />
        </View>

        <View>
          <Animated.View style={button}>
            <Button kind="primary" title={title} onPress={save} />
          </Animated.View>
          {past ? <Button kind="text" title={pagesChanged ? 'Save only pages a night' : 'Not now'} onPress={pagesChanged ? savePages : close} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}

/** A round arrow button. Holding it keeps stepping, faster after a moment, like the stepper in Clock. */
function Step({ icon, label, onStep, disabled, size = TARGET }: { icon: IconName; label: string; onStep: () => void; disabled?: boolean; size?: number }) {
  const c = useColors();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(onStep);
  latest.current = onStep;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (disabled) stop();
  }, [disabled]);
  const repeat = (wait: number) => {
    timer.current = setTimeout(() => {
      latest.current();
      repeat(Math.max(60, wait * 0.8));
    }, wait);
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPressIn={() => {
        onStep();
        repeat(420);
      }}
      onPressOut={stop}
      hitSlop={4}
      style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: pressed ? c.accent : c.line, backgroundColor: pressed ? c.raised : c.bg, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : 1 })}
    >
      <Icon name={icon} size={Math.round(size * 0.4)} color={c.accent} weight="semibold" />
    </Pressable>
  );
}
