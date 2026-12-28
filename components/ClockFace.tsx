// The running lap on the timer, in the face picked in Settings, Appearance. Every face is handed
// the same seconds; only the drawing differs.
import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line } from 'react-native-svg';
import { handMove, isRewind, REWIND_MS, TURN, type ClockFaceName, type Hand } from '../lib/clockFace';
import { clock } from '../lib/format';
import { useStore } from '../lib/store';
import { CHROME_SCALE, space, useColors, type Colors } from '../theme';
import { Text } from './Text';

/** As thick as the book's progress bar on Tonight. */
const RING = 6;

/**
 * How wide the clock is. The timer never scrolls, so this is part of the height left once the
 * rest of the screen has its own; what it does not take goes to the lap list.
 */
export function ringSize(room: { height: number; top: number; bottom: number; fontScale: number; compact: boolean }) {
  const rest = room.compact ? 494 : 554;
  const largerText = (Math.min(Math.max(room.fontScale, 1), CHROME_SCALE) - 1) * 130;
  const spare = room.height - room.top - room.bottom - rest - largerText;
  return Math.round(Math.min(220, Math.max(120, spare * 0.8)));
}

/**
 * How wide a time is, in ems, at the widest of the fonts on offer. Counted by character, so the
 * figures step down once, at an hour, and never jitter. It counts 9:59 as wide as 10:00.
 */
export function timeEms(text: string, mono: boolean) {
  const colons = text.length > 5 ? 2 : 1;
  const digits = Math.max(5, text.length) - colons;
  return digits * 0.62 + colons * (mono ? 0.62 : 0.32);
}

type Props = {
  face: ClockFaceName;
  seconds: number;
  /** The lap time, for a screen reader. */
  label: string;
  /** Seconds to beat on this lap; null with no pace on record. */
  budget: number | null;
  running: boolean;
  margin: string;
  marginTone: keyof Colors;
  compact: boolean;
  /** The clock's width. Original has none. */
  size: number;
  /** Buttons laid over the clock's row, at its middle height. */
  beside?: ReactNode;
};

export function ClockFace({ face, seconds, label, budget, running, margin, marginTone, compact, size, beside }: Props) {
  const c = useColors();
  const mono = useStore((s) => s.lib.settings.font === 'mono');
  const text = clock(seconds);
  const time = {
    variant: 'timer',
    color: running ? 'ink' : 'dim',
    numberOfLines: 1,
    adjustsFontSizeToFit: true,
    accessibilityRole: 'timer',
    accessibilityLabel: label,
  } as const;
  const marginLine = (
    <Text maxFontSizeMultiplier={CHROME_SCALE} variant="label" color={marginTone}>
      {margin}
    </Text>
  );

  if (face === 'original') {
    return (
      <>
        <View style={{ alignSelf: 'stretch' }}>
          <Text {...time} style={[{ alignSelf: 'stretch', textAlign: 'center' }, compact && { fontSize: 68, lineHeight: 78 }]}>
            {text}
          </Text>
          {beside}
        </View>
        {marginLine}
        <View style={[styles.track, { backgroundColor: c.raised }]} aria-hidden>
          {budget ? <View style={{ height: 4, width: `${Math.min(100, (seconds / budget) * 100)}%`, backgroundColor: seconds > budget ? c.bad : c.good }} /> : null}
        </View>
      </>
    );
  }

  const fontSize = Math.floor((size * 0.56) / timeEms(text, mono));
  return (
    <>
      <View style={{ alignSelf: 'stretch', alignItems: 'center' }}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} {...(face === 'dial' ? { accessible: true, accessibilityRole: 'timer', accessibilityLabel: label } : null)}>
          <Hands seconds={seconds} size={size} running={running} />
          {face === 'hybrid' ? (
            // On a plate the colour of the page, so the hands pass behind the figures. The clock sets
            // the room, so larger text cannot push them out of it.
            <View style={{ backgroundColor: c.bg, borderRadius: size * 0.12, paddingHorizontal: size * 0.03 }}>
              <Text {...time} maxFontSizeMultiplier={1} style={{ width: size * 0.6, textAlign: 'center', fontSize, lineHeight: Math.round(fontSize * 1.2) }}>
                {text}
              </Text>
            </View>
          ) : null}
        </View>
        {beside}
      </View>
      {marginLine}
    </>
  );
}

// Made on first use, so a screen that only imports this file needs nothing from Reanimated.
let arcCircle: ReturnType<typeof makeArc> | undefined;
const makeArc = () => Animated.createAnimatedComponent(Circle);

/** The ring that fills with the seconds, the marks, and the hands. They tick, and wind back when the lap starts over. */
export function Hands({ seconds, size, running }: { seconds: number; size: number; running: boolean }) {
  const c = useColors();
  const ArcCircle = (arcCircle ??= makeArc());
  const whole = Math.max(0, Math.floor(seconds));
  const last = useRef(whole);
  const second = useSharedValue(handMove('second', whole, whole)[0]);
  const minute = useSharedValue(handMove('minute', whole, whole)[0]);
  const hour = useSharedValue(handMove('hour', whole, whole)[0]);

  useEffect(() => {
    const from = last.current;
    last.current = whole;
    if (from === whole) return;
    const timing = { duration: isRewind(from, whole) ? REWIND_MS : 180, easing: isRewind(from, whole) ? Easing.inOut(Easing.cubic) : Easing.out(Easing.quad), reduceMotion: ReduceMotion.System };
    const move = (hand: Hand, value: SharedValue<number>) => {
      const [start, end] = handMove(hand, from, whole);
      value.value = start;
      value.value = withTiming(end, timing);
    };
    move('second', second);
    move('minute', minute);
    move('hour', hour);
  }, [whole, second, minute, hour]);

  const middle = size / 2;
  const r = (size - RING) / 2;
  const around = 2 * Math.PI * r;
  const reach = middle - RING;
  const arc = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - (((second.value % 360) + 360) % 360) / 360) }));
  const ink = running ? c.ink : c.dim;
  const accent = running ? c.accent : c.dim;
  return (
    <View style={StyleSheet.absoluteFill} aria-hidden>
      {/* Turned so the ring fills clockwise from the top. */}
      <View style={{ transform: [{ rotate: '-90deg' }] }}>
        <Svg width={size} height={size}>
          <Circle cx={middle} cy={middle} r={r} fill="none" stroke={c.raised} strokeWidth={RING} />
          <ArcCircle cx={middle} cy={middle} r={r} fill="none" stroke={accent} strokeWidth={RING} strokeDasharray={[around, around]} animatedProps={arc} />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            const [x, y] = [Math.cos(a), Math.sin(a)];
            const [outer, inner] = [reach - 5, reach - (i % 3 ? 9 : 14)];
            return <Line key={i} x1={middle + x * outer} y1={middle + y * outer} x2={middle + x * inner} y2={middle + y * inner} stroke={c.dim} strokeWidth={i % 3 ? 1 : 2} />;
          })}
        </Svg>
      </View>
      {/* A lap past an hour is rare, so its hand is only there when it has something to say. */}
      {whole >= TURN.minute ? <HandBar angle={hour} size={size} length={reach * 0.45} width={5} color={ink} /> : null}
      <HandBar angle={minute} size={size} length={reach * 0.72} width={5} color={ink} />
      <HandBar angle={second} size={size} length={reach - 2} width={2} tail={reach * 0.16} color={accent} />
      <View style={[styles.hub, { left: middle - 5, top: middle - 5, backgroundColor: accent }]} />
    </View>
  );
}

function HandBar({ angle, size, length, width, tail = 0, color }: { angle: SharedValue<number>; size: number; length: number; width: number; tail?: number; color: string }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, turn]}>
      <View style={{ position: 'absolute', left: (size - width) / 2, top: size / 2 - length, width, height: length + tail, borderRadius: width / 2, backgroundColor: color }} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  track: { alignSelf: 'stretch', height: 4, borderRadius: 2, overflow: 'hidden', marginTop: space.sm },
  hub: { position: 'absolute', width: 10, height: 10, borderRadius: 5 },
});
