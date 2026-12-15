// A badge drawn as a small beige book page: a leaf with a dog-eared corner and two more leaves
// under it, faint rules at the foot, and a progress wheel in the middle. Earned pages are warmer,
// their wheel is closed, and a ribbon bookmark hangs from the top edge. Pages still to come keep
// the same paper with the wheel part-way, so they read as "nearly", not as dead grey slots.
//
// The paper is the same on every theme on purpose: a page is a page. Only the outline follows the
// theme so it stays visible on Paper.
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';
import { badgeFace } from '../lib/badges';
import { haptic } from '../lib/haptics';
import type { BadgeKind } from '../lib/trends';
import type { Book } from '../lib/types';
import { serif, useColors } from '../theme';
import { Cover } from './Cover';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

/** Paper, ink and the ochre the wheel is drawn in. Checked for contrast on the sheet: ink 10:1, ochre 3.9:1. */
export const PAPER = {
  sheet: '#EEE4CE',
  earned: '#F4E7C5',
  under: '#DCCDAE',
  under2: '#CDBC98',
  fold: '#D9C7A0',
  rule: '#DDD0B4',
  track: '#DCCDAD',
  arc: '#B05D0E',
  ink: '#3A2E21',
  dim: '#7B6A53',
  ribbon: '#B8441F',
};

const MARK: Record<BadgeKind, IconName> = {
  first: 'sparkles',
  pages: 'pages',
  hours: 'timer',
  streak: 'moon',
  nights: 'moon',
  sitting: 'timer',
  haul: 'pages',
  quick: 'up',
  laps: 'restart',
  books: 'seal',
  finished: 'seal',
};

/**
 * The spring from the welcome flow (Apple's 0.55 s, 0.15 bounce, as mass/stiffness/damping), so the
 * wheels fill with the same feel as the rest of the app.
 */
export const SETTLE = { mass: 1, stiffness: 130, damping: 19.4 };

/** Figures of four characters and more step down so they never truncate inside the wheel (adjustsFontSizeToFit is iOS only). */
const fit = (figure: string) => (figure.length <= 3 ? 1 : 3.3 / figure.length);

const ACircle = Animated.createAnimatedComponent(Circle);

export type BadgePageProps = {
  kind: BadgeKind;
  value: number;
  /** 0 to 100. Earned badges are drawn full whatever is passed. */
  pct: number;
  earned: boolean;
  /** For finished-book badges: the cover goes inside the wheel. */
  book?: Pick<Book, 'title' | 'cover'>;
  /** Width in points; the page is 1.3 times as tall. */
  size?: number;
  /** Stagger for the wheel filling, in ms. */
  delay?: number;
  /** Just earned: the page lifts, the ribbon drops in, and one success haptic. */
  celebrate?: boolean;
  /** Words under the wheel in place of the kind's own, for Within reach marks that are not badges. */
  unit?: string;
};

export function BadgePage({ kind, value, pct, earned, book, size = 84, delay = 0, celebrate = false, unit }: BadgePageProps) {
  const c = useColors();
  const reduce = useReducedMotion();
  const w = size;
  const h = Math.round(size * 1.3);
  const ear = Math.round(w * 0.16);
  const r = w * 0.3;
  const stroke = Math.max(3, w * 0.065);
  const cx = w / 2;
  const cy = h * 0.42;
  const circ = 2 * Math.PI * r;
  const target = earned ? 1 : Math.max(0, Math.min(1, pct / 100));
  const face = badgeFace({ kind, value });
  const small = w < 72;

  const fill = useSharedValue(reduce ? target : 0);
  const lift = useSharedValue(celebrate && !reduce ? 0 : 1);
  const drop = useSharedValue(earned && celebrate && !reduce ? 0 : 1);

  useEffect(() => {
    if (reduce) {
      fill.value = target;
      return;
    }
    fill.value = withDelay(delay, withSpring(target, { ...SETTLE, reduceMotion: ReduceMotion.System }));
  }, [target, delay, reduce, fill]);

  useEffect(() => {
    if (!celebrate) return;
    if (reduce) {
      lift.value = 1;
      drop.value = 1;
    } else {
      // The page settles first, the wheel closes, then the ribbon falls into place with a little bounce.
      lift.value = withDelay(delay, withSpring(1, { mass: 1, stiffness: 180, damping: 12 }));
      drop.value = withDelay(delay + 520, withSpring(1, { mass: 1, stiffness: 220, damping: 11 }));
    }
    const t = setTimeout(() => haptic.record(), delay + 520);
    return () => clearTimeout(t);
  }, [celebrate, delay, reduce, lift, drop]);

  const arc = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - fill.value) }));
  const page = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - lift.value) * 10 }, { scale: 0.86 + lift.value * 0.14 }],
    opacity: celebrate ? Math.min(1, lift.value * 1.6) : 1,
  }));
  const ribbon = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - drop.value) * h * 0.3 }], opacity: drop.value }));

  const sheet = earned ? PAPER.earned : PAPER.sheet;
  const outline = c.line;
  const ruleY = [0.8, 0.86, 0.92].map((f) => h * f);
  const rx = Math.max(2, w * 0.03);

  return (
    <Animated.View accessible={false} style={[{ width: w + 4, height: h + 4 }, page]}>
      <Svg width={w + 4} height={h + 4}>
        {/* The leaves underneath, a little skewed, so it reads as a page off a book and not a card. */}
        <G transform={`rotate(3.5 ${w / 2} ${h})`}>
          <Path d={`M${rx},2 H${w - 2} V${h} H2 V${rx + 2} Z`} fill={PAPER.under2} />
        </G>
        <G transform={`rotate(1.6 ${w / 2} ${h})`}>
          <Path d={`M${rx},1 H${w - 1} V${h} H1 V${rx + 1} Z`} fill={PAPER.under} />
        </G>
        <Path d={`M${rx},0 H${w - ear} L${w},${ear} V${h - rx} Q${w},${h} ${w - rx},${h} H${rx} Q0,${h} 0,${h - rx} V${rx} Q0,0 ${rx},0 Z`} fill={sheet} stroke={outline} strokeWidth={0.75} />
        {/* The dog-ear. */}
        <Path d={`M${w - ear},0 V${ear * 0.85} Q${w - ear},${ear} ${w - ear * 0.85},${ear} H${w} Z`} fill={PAPER.fold} stroke={outline} strokeWidth={0.5} />
        {small
          ? null
          : ruleY.map((y, i) => <Line key={y} x1={w * 0.16} x2={w * (i === 2 ? 0.6 : 0.84)} y1={y} y2={y} stroke={PAPER.rule} strokeWidth={1} />)}
        <Circle cx={cx} cy={cy} r={r} stroke={PAPER.track} strokeWidth={stroke} fill="none" strokeDasharray={earned || target > 0 ? undefined : `${stroke * 0.2} ${stroke * 1.4}`} strokeLinecap="round" />
        <ACircle
          cx={cx}
          cy={cy}
          r={r}
          stroke={PAPER.arc}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circ} ${circ}`}
          strokeLinecap="round"
          animatedProps={arc}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
        {earned ? <Circle cx={cx} cy={cy} r={r - stroke * 1.1} stroke={PAPER.arc} strokeOpacity={0.35} strokeWidth={0.75} fill="none" /> : null}
      </Svg>

      {/* What sits inside the wheel: the cover for a finished book, otherwise the kind's mark and the figure. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: w, top: cy - r, height: r * 2, alignItems: 'center', justifyContent: 'center' }}>
        {kind === 'finished' && book ? (
          <Cover book={book} width={Math.round(r * 0.95)} />
        ) : (
          <>
            {small ? null : <Icon name={MARK[kind]} size={Math.round(w * 0.12)} color={earned ? PAPER.arc : PAPER.dim} weight="semibold" />}
            <Text
              maxFontSizeMultiplier={1}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ fontFamily: serif, fontWeight: '600', color: earned ? PAPER.ink : PAPER.dim, fontSize: Math.round(w * 0.2 * fit(face.figure)), lineHeight: Math.round(w * 0.24 * fit(face.figure)), maxWidth: r * 1.6, textAlign: 'center' }}
            >
              {face.figure}
            </Text>
          </>
        )}
      </View>
      {small ? null : (
        <View pointerEvents="none" style={{ position: 'absolute', left: w * 0.1, width: w * 0.8, top: cy + r + stroke * 0.9, alignItems: 'center' }}>
          <Text maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: Math.max(8, Math.round(w * 0.105)), lineHeight: Math.round(w * 0.14), color: PAPER.dim, letterSpacing: 0.4, textTransform: 'uppercase', fontWeight: '600' }}>
            {unit ?? face.unit}
          </Text>
        </View>
      )}

      {earned ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: -2, left: Math.round(w * 0.14), width: Math.max(6, Math.round(w * 0.09)), height: Math.round(h * 0.26), overflow: 'hidden' }, ribbon]}>
          <Svg width="100%" height="100%" viewBox="0 0 10 30" preserveAspectRatio="none">
            <Path d="M0,0 H10 V30 L5,24 L0,30 Z" fill={PAPER.ribbon} />
          </Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/** A quick press-in on the page itself, for places that tap through to a badge. */
export function usePagePress() {
  const s = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - s.value) * -8}deg` }] }));
  return {
    style,
    onPressIn: () => {
      s.value = withTiming(0.9, { duration: 90, reduceMotion: ReduceMotion.System });
    },
    onPressOut: () => {
      s.value = withSpring(1, { mass: 0.4, stiffness: 420, damping: 14, reduceMotion: ReduceMotion.System });
    },
  };
}
