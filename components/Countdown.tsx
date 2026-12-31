// 3, 2, 1 before the timer starts. It covers the timer screen: a ring fills by a third on
// each count while the number changes inside it. A tap anywhere starts at once.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { COUNT_MS, COUNTS, ringFill, startCountdown, WAIT_MS } from '../lib/countdown';
import { CHROME_SCALE, space, useColors } from '../theme';
import { Cover, type CoverBook } from './Cover';
import { Press } from './Press';
import { Text } from './Text';

const SIZE = 240;
const RING = 10;
const RADIUS = (SIZE - RING) / 2;
const AROUND = 2 * Math.PI * RADIUS;

const ArcCircle = Animated.createAnimatedComponent(Circle);

/** `onDone` starts the timer; it is called once. Unmounting, as when the sheet is pulled down, cancels. */
export function Countdown({ title, book, onDone }: { title: string; book?: CoverBook | null; onDone: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const shown = useSharedValue(0);
  const fill = useSharedValue(0);
  // Which number is in the middle: 0 is the 3, 1 the 2, 2 the 1, and in between, one is giving way to the next.
  const turn = useSharedValue(-1);
  const run = useRef<ReturnType<typeof startCountdown> | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    shown.value = withTiming(1, { duration: 220, reduceMotion: ReduceMotion.System });
    let counting: ReturnType<typeof startCountdown> | null = null;
    const begin = () => {
      counting = startCountdown({
        onCount: (count) => {
          fill.value = withTiming(ringFill(count), { duration: COUNT_MS, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System });
          turn.value = withTiming(COUNTS.indexOf(count), { duration: 320, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
          AccessibilityInfo.announceForAccessibility(String(count));
        },
        onDone: () => done.current(),
      });
      run.current = counting;
    };
    // The screen is still sliding up: wait, then count a full 3, 2, 1.
    const wait = setTimeout(begin, WAIT_MS);
    // Locking the phone or leaving the app stops the count from running, and the reading has begun: start now.
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'background') return;
      clearTimeout(wait);
      if (counting) counting.finish();
      else done.current();
    });
    return () => {
      sub.remove();
      clearTimeout(wait);
      counting?.cancel();
    };
  }, [shown, fill, turn]);

  const cover = useAnimatedStyle(() => ({ opacity: shown.value }));
  // A round-ended line of no length still draws a dot, so there is none until it moves.
  const arc = useAnimatedProps(() => ({ strokeDashoffset: AROUND * (1 - fill.value), strokeOpacity: fill.value > 0.001 ? 1 : 0 }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.surface }, cover]} accessibilityViewIsModal>
      <Press accessibilityLabel="Start now" accessibilityHint="Skips the countdown" scale={1} onPress={() => (run.current ? run.current.skip() : done.current())} style={[StyleSheet.absoluteFill, styles.middle, { paddingBottom: insets.bottom }]}>
        <View style={styles.book}>
          {book ? <Cover book={book} size="l" /> : null}
          <Text variant="heading" center numberOfLines={2} style={styles.title}>
            {title}
          </Text>
          {book?.author ? (
            <Text variant="caption" center numberOfLines={1}>
              {book.author}
            </Text>
          ) : null}
        </View>
        <View style={styles.ring}>
          {/* Turned so the ring fills clockwise from the top. */}
          <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
            <Svg width={SIZE} height={SIZE}>
              <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={c.line} strokeWidth={RING} />
              <ArcCircle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={c.accent} strokeWidth={RING} strokeLinecap="round" strokeDasharray={[AROUND, AROUND]} animatedProps={arc} />
            </Svg>
          </View>
          {COUNTS.map((count, i) => (
            <Digit key={count} count={count} at={i} turn={turn} />
          ))}
        </View>
        <Text variant="label" center maxFontSizeMultiplier={CHROME_SCALE}>
          Tap to start now
        </Text>
      </Press>
    </Animated.View>
  );
}

/** One number: it settles in from a little large, and shrinks away as the next one comes. */
function Digit({ count, at, turn }: { count: number; at: number; turn: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const past = Math.max(-1, Math.min(1, turn.value - at));
    return { opacity: Math.max(0, 1 - Math.abs(past) * 1.6), transform: [{ scale: 1 - past * 0.4 }] };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.middle, style]}>
      <Text variant="timer" center maxFontSizeMultiplier={1} style={styles.digit}>
        {count}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  book: { alignItems: 'center', gap: space.sm, paddingHorizontal: space.side },
  title: { maxWidth: 320 },
  ring: { width: SIZE, height: SIZE, marginTop: space.xl, marginBottom: space.lg },
  digit: { fontSize: 120, lineHeight: 140 },
});
