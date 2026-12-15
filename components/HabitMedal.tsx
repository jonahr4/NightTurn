// A Habit record drawn as a round medal: beige paper (the badges' paper, so the two read as one
// family), a closed ochre ring, the figure in the middle, and two ribbon tails underneath.
// The paper is the same on every theme on purpose, as with the badge pages.
import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { serif } from '../theme';
import { Text } from './Text';

/** From the badge pages: sheet, ring and ink, contrast checked on the sheet (ink 10:1, ochre 3.9:1). */
const PAPER = { sheet: '#F4E7C5', rule: '#DDD0B4', arc: '#B05D0E', ink: '#3A2E21', dim: '#7B6A53', ribbon: '#B8441F' };

type Props = { kicker: string; value: string; detail: string; size?: number; delay?: number };

export function HabitMedal({ kicker, value, detail, size = 92, delay = 0 }: Props) {
  // "40 pages" -> "40" big in the middle, "pages" small under it.
  const [figure, ...rest] = value.split(' ');
  const unit = rest.join(' ');
  const r = size / 2;
  const tail = size * 0.26;
  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify().damping(18).reduceMotion(ReduceMotion.System)}
      style={{ flex: 1, alignItems: 'center', gap: 6, minWidth: size }}
      accessible
      accessibilityLabel={`${kicker}: ${value}, ${detail}`}
    >
      <View style={{ width: size, height: size + tail * 0.7 }}>
        <Svg width={size} height={size + tail * 0.7} style={{ position: 'absolute' }}>
          {/* Ribbon tails, behind the disc. */}
          <Path d={`M ${r - size * 0.2} ${size * 0.75} L ${r - size * 0.28} ${size + tail * 0.7} L ${r - size * 0.14} ${size + tail * 0.42} L ${r - size * 0.04} ${size + tail * 0.7} L ${r - size * 0.02} ${size * 0.8} Z`} fill={PAPER.ribbon} />
          <Path d={`M ${r + size * 0.2} ${size * 0.75} L ${r + size * 0.28} ${size + tail * 0.7} L ${r + size * 0.14} ${size + tail * 0.42} L ${r + size * 0.04} ${size + tail * 0.7} L ${r + size * 0.02} ${size * 0.8} Z`} fill={PAPER.ribbon} opacity={0.85} />
          <Circle cx={r} cy={r} r={r - 1} fill={PAPER.sheet} />
          <Circle cx={r} cy={r} r={r - 5} fill="none" stroke={PAPER.arc} strokeWidth={4} />
          <Circle cx={r} cy={r} r={r - 10} fill="none" stroke={PAPER.rule} strokeWidth={1} strokeDasharray="2 3" />
        </Svg>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: serif, fontSize: figure.length > 3 ? size * 0.24 : size * 0.32, lineHeight: size * 0.36, fontWeight: '600', color: PAPER.ink, fontVariant: ['tabular-nums'] }}>
            {figure}
          </Text>
          {unit ? (
            <Text allowFontScaling={false} style={{ fontSize: 11, lineHeight: 13, fontWeight: '600', color: PAPER.dim, textTransform: 'uppercase', letterSpacing: 0.6 }}>
              {unit}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: 1 }}>
        <Text variant="label" color="ink" center numberOfLines={1}>
          {kicker}
        </Text>
        <Text variant="caption" center numberOfLines={2}>
          {detail}
        </Text>
      </View>
    </Animated.View>
  );
}
