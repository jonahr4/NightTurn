// A vertical slider drawn as a pile of books. Drag up the pile to add books, down to take them away;
// every book you pass ticks (a firmer tick at the round numbers). The pile re-stacks when the goal is set.
import { useMemo, useRef } from 'react';
import { PanResponder, View } from 'react-native';
import Animated, { Easing, interpolate, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { haptic } from '../lib/haptics';
import { BOOKS_GOAL_MAX } from '../lib/types';
import { radius, useColors } from '../theme';
import { Text } from './Text';

/** The tallest pile the slider draws, which is also the largest goal. */
export const STACK_MAX = BOOKS_GOAL_MAX;
/** Numbers that get a label on the side and a firmer tick. */
export const STACK_MARKS = [12, 24, 36, 52];

// Books on a real pile are not the same size: fixed by position, so the pile never shuffles.
const WIDTHS = [0.92, 1, 0.84, 0.96, 0.88, 1, 0.8, 0.94, 0.9, 0.98];
const SHIFTS = [0, -4, 5, -2, 3, -5, 2, 0, -3, 4];
const spring = { mass: 0.5, stiffness: 260, damping: 20, reduceMotion: ReduceMotion.System };

type Props = {
  value: number;
  onChange: (n: number) => void;
  /** Fires when a finger goes down or up, so the page can stop scrolling meanwhile. */
  onDragging?: (on: boolean) => void;
  /** Bump this to replay the re-stack animation (a goal was just set). */
  settle?: number;
  height?: number;
  label: string;
};

export function BookStack({ value, onChange, onDragging, settle = 0, height = 320, label }: Props) {
  const c = useColors();
  const rowH = height / STACK_MAX;
  // `level` is how many books are lit, animated; `value` is what the finger says.
  const level = useSharedValue(Math.min(value, STACK_MAX));
  const last = useRef(value);
  const now = useRef(value);
  const lastSettle = useRef(settle);

  if (value !== last.current) {
    last.current = value;
    now.current = value;
    level.value = withSpring(Math.min(value, STACK_MAX), spring);
  }
  if (settle !== lastSettle.current) {
    lastSettle.current = settle;
    level.value = withSequence(withTiming(0, { duration: 220, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }), withSpring(Math.min(value, STACK_MAX), { ...spring, stiffness: 140, damping: 14 }));
  }

  const move = (y: number) => {
    const n = Math.max(0, Math.min(STACK_MAX, Math.round(STACK_MAX * (1 - y / height))));
    if (n === now.current) return;
    now.current = n;
    if (STACK_MARKS.includes(n)) haptic.tap();
    else haptic.select();
    onChange(n);
  };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (e) => {
          onDragging?.(true);
          move(e.nativeEvent.locationY);
        },
        onPanResponderMove: (e) => move(e.nativeEvent.locationY),
        onPanResponderRelease: () => onDragging?.(false),
        onPanResponderTerminate: () => onDragging?.(false),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [height],
  );

  const marker = useAnimatedStyle(() => ({ transform: [{ translateY: (STACK_MAX - level.value) * rowH - 12 }] }));
  const shown = Math.min(value, STACK_MAX);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: STACK_MAX, now: shown, text: `${value} books` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const n = Math.max(0, Math.min(STACK_MAX, value + (e.nativeEvent.actionName === 'increment' ? 1 : -1)));
        haptic.select();
            onChange(n);
      }}
      style={{ height, flexDirection: 'row', gap: 10 }}
    >
      <View pointerEvents="none" style={{ width: 22, height }}>
        {STACK_MARKS.map((m) => (
          <Text key={m} variant="caption" style={{ position: 'absolute', right: 0, top: (STACK_MAX - m) * rowH - 9 }}>
            {m}
          </Text>
        ))}
      </View>
      <View style={{ flex: 1, height }} {...pan.panHandlers}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end', borderBottomWidth: 3, borderColor: c.line }}>
          {Array.from({ length: STACK_MAX }, (_, k) => STACK_MAX - k).map((i) => (
            <Book key={i} index={i} level={level} rowH={rowH} />
          ))}
        </View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 24, justifyContent: 'center' }, marker]}>
          <View style={{ height: 1, backgroundColor: c.accent, opacity: 0.5 }} />
          <View style={{ position: 'absolute', right: 0, minWidth: 34, height: 24, borderRadius: 12, paddingHorizontal: 8, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="label" style={{ color: c.bg, fontWeight: '700' }}>
              {shown}
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

/** One book in the pile: an outline always, and a lit cover that slides in as the level reaches it. */
function Book({ index, level, rowH }: { index: number; level: SharedValue<number>; rowH: number }) {
  const c = useColors();
  const w = WIDTHS[index % WIDTHS.length];
  const shift = SHIFTS[(index * 3) % SHIFTS.length];
  const lit = useDerivedValue(() => interpolate(level.value, [index - 1, index], [0, 1], 'clamp'));
  const cover = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ translateX: (1 - lit.value) * -18 }, { scaleX: 0.96 + lit.value * 0.04 }] }));
  const frame = { height: rowH - 1.5, marginTop: 1.5, width: `${w * 100}%` as `${number}%`, marginLeft: shift, borderRadius: radius.spine + 1 };
  return (
    <View style={[frame, { backgroundColor: c.raised, borderWidth: 0.5, borderColor: c.line }]}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, cover]}>
        <View style={{ flex: 1, borderRadius: radius.spine + 1, backgroundColor: c.accent, opacity: index % 2 ? 1 : 0.82 }} />
      </Animated.View>
    </View>
  );
}
