// 3, 2, 1 before the timer starts. It covers the sheet it was started from: a ring fills by a third on
// each count while the number changes inside it. A tap anywhere starts at once, Cancel goes back.
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { COUNTS, ringFill, startCountdown } from '../lib/countdown';
import { CHROME_SCALE, space, TARGET, useColors } from '../theme';
import { Button } from './controls';
import { COLUMN } from './layout';
import { Press } from './Press';
import { Text } from './Text';

const SIZE = 240;
const RING = 10;
const RADIUS = (SIZE - RING) / 2;
const AROUND = 2 * Math.PI * RADIUS;

const ArcCircle = Animated.createAnimatedComponent(Circle);

/** `onDone` starts the timer; it is called once. Unmounting, as when the sheet is pulled down, cancels. */
export function Countdown({ title, onDone, onCancel }: { title: string; onDone: () => void; onCancel: () => void }) {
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
    const counting = startCountdown({
      onCount: (count) => {
        // The sweep ends well inside the second, so each third is seen to land before the next.
        fill.value = withTiming(ringFill(count), { duration: 700, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System });
        turn.value = withTiming(COUNTS.indexOf(count), { duration: 320, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
        AccessibilityInfo.announceForAccessibility(String(count));
      },
      onDone: () => done.current(),
    });
    run.current = counting;
    // Locking the phone or leaving the app stops the count from running, and the reading has begun: start now.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') counting.finish();
    });
    return () => {
      sub.remove();
      counting.cancel();
    };
  }, [shown, fill, turn]);

  const cover = useAnimatedStyle(() => ({ opacity: shown.value }));
  // A round-ended line of no length still draws a dot, so there is none until it moves.
  const arc = useAnimatedProps(() => ({ strokeDashoffset: AROUND * (1 - fill.value), strokeOpacity: fill.value > 0.001 ? 1 : 0 }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.surface }, cover]} accessibilityViewIsModal>
      <Press accessibilityLabel="Start now" accessibilityHint="Skips the countdown" scale={1} onPress={() => run.current?.skip()} style={[StyleSheet.absoluteFill, styles.middle, { paddingBottom: insets.bottom }]}>
        <Text variant="heading" center numberOfLines={2} style={styles.title}>
          {title}
        </Text>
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
      <View style={styles.head}>
        <Button kind="text" title="Cancel" onPress={onCancel} style={styles.cancel} />
      </View>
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
  title: { maxWidth: 320, paddingHorizontal: space.side },
  ring: { width: SIZE, height: SIZE, marginVertical: space.xxl },
  digit: { fontSize: 120, lineHeight: 140 },
  // Where the form's own top row is, so Cancel is level with the Close button it stands in for. Only the button takes touches.
  head: { position: 'absolute', top: 0, left: 0, right: 0, width: '100%', maxWidth: COLUMN, marginHorizontal: 'auto', flexDirection: 'row', paddingHorizontal: space.side, paddingTop: space.lg, pointerEvents: 'box-none' },
  cancel: { minHeight: TARGET, paddingHorizontal: 0 },
});
