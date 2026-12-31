// The heart of the app. One thumb, half asleep: the Lap button is the biggest thing
// on screen and says which page to tap it at. Nothing here scrolls, so text size is
// capped before it could push that button off screen.
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Countdown } from '../components/Countdown';
import { Button, IconButton } from '../components/controls';
import { Icon, type IconName } from '../components/Icon';
import { LapSize } from '../components/LapSize';
import { COLUMN, Empty, Figures } from '../components/layout';
import { ClockFace, ringSize } from '../components/ClockFace';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useAttempt, useClose, useNow } from '../hooks';
import { changeLapSize, discardTimer, nudgeLap, pauseForNote, pauseTimer, recordLap, restartLap, resumeTimer, startTimer, undoLap, verdictWords } from '../lib/actions';
import { confirmDestructive } from '../lib/confirm';
import { clock, paceText } from '../lib/format';
import { lapWords, splitWords } from '../lib/laps';
import { useBook, useLive, useStore } from '../lib/store';
import { REWIND_MS } from '../lib/clockFace';
import * as T from '../lib/timer';
import { lapChoices } from '../lib/types';
import { CHROME_SCALE, radius, space, TARGET, useColors } from '../theme';

const spoken = (seconds: number) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)} minutes ${s % 60} seconds`;
};

export default function Timer() {
  const live = useLive();
  const book = useBook(live?.bookId);
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const close = useClose();
  const { height, fontScale } = useWindowDimensions();
  const running = !!live?.runningSince;
  const now = useNow(running);
  const verdict = useStore((s) => s.verdict);
  const compact = height < 740;
  const face = useStore((s) => s.lib.settings.clock_face ?? 'original');
  const ring = face === 'original' ? 0 : ringSize({ height, top: Math.max(insets.top, space.md), bottom: Math.max(insets.bottom, space.md), fontScale, compact });

  // The screen stays on while the clock runs, unless Settings says otherwise.
  const awake = useStore((s) => s.lib.settings.awake !== false);
  useEffect(() => {
    if (!running || !awake) return;
    activateKeepAwakeAsync('timer').catch(() => {});
    return () => void deactivateKeepAwake('timer').catch(() => {});
  }, [running, awake]);

  useEffect(() => {
    if (!verdict) return;
    const timer = setTimeout(() => useStore.setState({ verdict: null }), 4500);
    return () => clearTimeout(timer);
  }, [verdict]);

  // Laps run newest first, so a new lap lands at the top: bring the list there when one is recorded.
  // Undo, pause and resume leave it where it was scrolled.
  const list = useRef<FlashListRef<T.Live['splits'][number] & { n: number }>>(null);
  const laps = live?.splits.length ?? 0;
  const lapsBefore = useRef(laps);
  const pending = useStore((s) => s.pending);
  const pendingBook = useBook(pending?.bookId);
  const { attempt } = useAttempt();
  useEffect(() => {
    if (laps > lapsBefore.current) list.current?.scrollToOffset({ offset: 0, animated: false });
    lapsBefore.current = laps;
  }, [laps]);

  // The screen is already up: count down here, and start the clock only when the count ends.
  if (!live && pending) {
    const begin = () =>
      attempt(() => {
        try {
          startTimer(pending.bookId, pending.page, pending.size, pending.pages, { unit: pending.unit, percent: pending.percent });
        } catch (e) {
          useStore.setState({ pending: null });
          router.replace({ pathname: '/start', params: { book: pending.bookId } });
          throw e;
        }
        useStore.setState({ pending: null });
      });
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <Countdown title={pendingBook?.title ?? 'Reading'} book={pendingBook} onDone={begin} />
      </View>
    );
  }

  if (!live) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, justifyContent: 'center', padding: space.side }}>
        <Empty title="No timer running">
          <Button title="Close" onPress={close} />
        </Empty>
      </View>
    );
  }

  const total = book?.total_pages ?? 0;
  const target = T.lapTarget(live, total);
  const page = T.currentPage(live);
  const words = lapWords(live, total);
  const seconds = T.lapMs(live, now) / 1000;
  const budget = live.par && target ? live.par * target : null;
  const pace = T.livePace(live);
  const behind = !!budget && seconds > budget;

  let margin = target ? words.size : 'You reached the last page.';
  if (budget) {
    if (seconds > budget * 4 && seconds > 900) margin = 'Dozed off? You can restart this lap’s clock.';
    else if (!behind) margin = `${clock(Math.floor(budget) - Math.floor(seconds))} left to beat ${clock(budget)}`;
    else margin = `${clock(seconds - budget)} over your usual ${clock(budget)}`;
  }
  const marginTone = !budget ? 'dim' : behind ? 'bad' : 'good';

  const splits = live.splits.map((s, i) => ({ ...s, n: i + 1 })).reverse();
  const lapTitle = !running ? 'Paused' : target ? `Lap ${live.splits.length + 1}` : 'End of book';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: Math.max(insets.top, space.md) }}>
      <View style={[styles.column, styles.header]}>
        <IconButton icon="down" label="Hide the timer. It keeps running" onPress={close} />
        <Text maxFontSizeMultiplier={CHROME_SCALE} variant="heading" center numberOfLines={1} style={{ flex: 1 }}>
          {book?.title ?? 'Reading'}
        </Text>
        <IconButton
          icon="close"
          label="Discard this session"
          color={c.dim}
          onPress={() =>
            confirmDestructive('Discard this session?', 'Nothing will be logged.', 'Discard session', () => {
              discardTimer();
              close();
            }, 'Keep reading')
          }
        />
      </View>

      <View style={[styles.column, styles.stage, compact && { paddingVertical: 0 }]}>
        <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label">
          {lapTitle}
          {target ? `, ${words.range}` : ''}
        </Text>
        <ClockFace
          face={face}
          seconds={seconds}
          label={`${running ? 'Current lap' : 'Paused, current lap'} ${spoken(seconds)}`}
          budget={budget}
          running={running}
          margin={margin}
          marginTone={marginTone}
          compact={compact}
          size={ring}
          beside={
            // Past an hour Original's digits need the whole row on a phone, so there the buttons move up
            // to the corners above them. The dials never grow, so theirs stay at the middle.
            <View style={[styles.nudges, face === 'original' && seconds >= 3600 && { transform: [{ translateY: compact ? -44 : -54 }] }]}>
              <Nudge title="-15s" label="Take 15 seconds off this lap" onPress={() => nudgeLap(-T.NUDGE_MS)} />
              <Nudge title="+15s" label="Add 15 seconds to this lap" onPress={() => nudgeLap(T.NUDGE_MS)} />
            </View>
          }
        />
        {/* With hands, the result waits until they have wound back, or it would cover them. */}
        {verdict ? (
          <Animated.View entering={FadeInDown.duration(220).delay(face === 'original' ? 0 : REWIND_MS).reduceMotion(ReduceMotion.System)} exiting={FadeOut.reduceMotion(ReduceMotion.System)} style={[styles.verdict, { backgroundColor: c.raised, borderColor: verdict.record ? c.accent : c.line }]}>
            <Press accessibilityLabel="Dismiss lap result" onPress={() => useStore.setState({ verdict: null })} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
              <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label">
                Lap {verdict.n}, {splitWords(live, verdict.n - 1, total)} in {clock(verdict.seconds)}
              </Text>
              <Text variant="figure" color={verdict.delta == null || Math.abs(verdict.delta) < 1 ? 'ink' : verdict.delta < 0 ? 'good' : 'bad'}>
                {verdictWords(verdict.delta)}
              </Text>
              <Text maxFontSizeMultiplier={CHROME_SCALE} variant="caption">{verdict.delta == null ? 'This sets your pace to beat.' : verdict.bestTonight && !verdict.record ? 'than your usual pace. Best lap tonight.' : 'than your usual pace'}</Text>
              {verdict.record ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <Icon name="asterisk" size={14} color={c.accent} />
                  <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label" color="accent">
                    Your fastest 10 pages ever
                  </Text>
                </View>
              ) : null}
            </Press>
          </Animated.View>
        ) : null}
      </View>

      <View style={[styles.column, { paddingHorizontal: space.side }]}>
        <Figures
          maxScale={CHROME_SCALE}
          items={[
            { label: 'Session', value: clock(T.sessionMs(live, now) / 1000) },
            { label: 'Seconds a page', value: pace ? paceText(pace) : '-', tone: !pace || !live.par ? undefined : pace <= live.par ? 'good' : 'bad' },
            { label: 'Laps', value: String(live.splits.length) },
          ]}
        />
      </View>

      <View style={[styles.column, { flex: 1, minHeight: 0, paddingHorizontal: space.side, marginTop: space.md }]}>
        {splits.length ? (
          <FlashList
            ref={list}
            data={splits}
            // On by default, this holds the previous lap in place and pushes the new one out of sight above it.
            maintainVisibleContentPosition={{ disabled: true }}
            keyExtractor={(s) => String(s.n)}
            renderItem={({ item }) => {
              const read = splitWords(live, item.n - 1, total);
              const delta = live.par ? item.ms / 1000 - live.par * item.pages : null;
              return (
                <View style={[styles.split, { borderColor: c.line }]} accessible accessibilityLabel={`Lap ${item.n}, ${read}, ${spoken(item.ms / 1000)}${delta == null ? '' : `, ${verdictWords(delta)}`}`}>
                  <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label" style={{ width: 64 }}>
                    Lap {item.n}
                  </Text>
                  <Text maxFontSizeMultiplier={CHROME_SCALE} variant="caption" style={{ flex: 1 }}>
                    {read}
                  </Text>
                  <Text maxFontSizeMultiplier={CHROME_SCALE} variant="heading">{clock(item.ms / 1000)}</Text>
                  <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label" color={delta == null ? 'dim' : delta <= 0 ? 'good' : 'bad'} style={{ width: 62, textAlign: 'right' }}>
                    {delta == null ? '' : `${delta <= 0 ? '-' : '+'}${clock(Math.abs(delta))}`}
                  </Text>
                </View>
              );
            }}
          />
        ) : (
          <Text maxFontSizeMultiplier={CHROME_SCALE} variant="caption" center style={{ paddingTop: space.sm }}>
            {live.par ? (target ? `Tap Lap when you reach ${words.goal}.` : 'Tap Stop to log it.') : 'No pace on record yet. This lap sets it.'}
          </Text>
        )}
      </View>

      <View style={[styles.column, styles.footer, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
          <Tool icon="undo" label="Undo lap" disabled={!live.splits.length} onPress={undoLap} />
          <Tool
            icon="note"
            label="Note"
            onPress={() => {
              // The clock holds while writing and picks up again when the note closes.
              const held = pauseForNote();
              router.push({ pathname: '/note', params: { book: live.bookId, session: live.sessionId, page: String(page), held: held ? '1' : '' } });
            }}
          />
          <Tool
            icon="restart"
            label="Restart lap"
            onPress={() => confirmDestructive("Restart this lap's clock?", 'The time on the running lap is thrown away. Earlier laps stay.', 'Restart lap', restartLap, 'Keep the time')}
          />
        </View>
        <LapSize live={live} total={total} />
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Button title={running ? 'Pause' : 'Resume'} icon={running ? 'pause' : 'play'} onPress={running ? pauseTimer : resumeTimer} style={{ flex: 1, minHeight: 56 }} />
          <Button title="Stop and log" icon="stop" onPress={() => router.push('/stop')} style={{ flex: 1, minHeight: 56 }} />
        </View>
        <Press
          accessibilityLabel={!running ? 'Resume the timer' : target ? `Lap. Tap when you reach ${words.goal}` : 'Finish the book'}
          accessibilityHint={running && target ? 'Records a lap split' : undefined}
          onPress={!running ? resumeTimer : target ? recordLap : () => router.push('/stop')}
          scale={0.96}
          style={[styles.lap, { backgroundColor: c.accent }, compact && { minHeight: 84 }]}
        >
          <Text variant="figure" color="onAccent">
            {!running ? 'Resume' : target ? 'Lap' : 'Finish book'}
          </Text>
          {running && target ? (
            <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label" color="onAccent">
              at {words.goal}
            </Text>
          ) : null}
        </Press>
      </View>
    </View>
  );
}

function Tool({ icon, label, onPress, disabled }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={label} accessibilityState={{ disabled }} onPress={onPress} disabled={disabled} style={{ alignItems: 'center', gap: 2, minWidth: 88 }}>
      <Icon name={icon} color={c.accent} />
      <Text maxFontSizeMultiplier={CHROME_SCALE} variant="caption">{label}</Text>
    </Press>
  );
}

function Nudge({ title, label, onPress }: { title: string; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={label} onPress={onPress} style={[styles.nudge, { backgroundColor: c.raised }]}>
      <Text maxFontSizeMultiplier={1.15} variant="label" color="accent" numberOfLines={1}>
        {title}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  // Every part of the screen keeps the same column, so on an iPad the bar, figures, laps and buttons share their edges.
  column: { width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md },
  stage: { alignItems: 'center', gap: space.xs, paddingHorizontal: space.side, paddingVertical: space.lg },
  // Capped, so on an iPad the buttons stay beside the clock instead of out at the column's edges.
  nudges: { position: 'absolute', top: 0, bottom: 0, width: '100%', maxWidth: 360, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', pointerEvents: 'box-none' },
  nudge: { width: TARGET, height: TARGET, borderRadius: TARGET / 2, alignItems: 'center' },
  verdict: { position: 'absolute', left: space.side, right: space.side, top: 0, bottom: 0, borderRadius: radius.panel, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: space.md },
  split: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40, borderBottomWidth: StyleSheet.hairlineWidth },
  footer: { paddingHorizontal: space.side, paddingTop: space.sm, gap: space.md },
  lap: { minHeight: 112, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
