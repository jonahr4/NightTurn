// The year waiting beside the calendar: a ring in the gap a pull opens, filling as it is pulled.
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedProps, useAnimatedStyle, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { pullFill, type Side } from '../lib/yearPull';
import { space, useColors } from '../theme';
import { Text } from './Text';

const SIZE = 52;
const RING = 3.5;
const RADIUS = (SIZE - RING) / 2;
const AROUND = 2 * Math.PI * RADIUS;

const ArcCircle = Animated.createAnimatedComponent(Circle);

/** `past` is how far the grid is beyond its edge; `armed` is true while letting go would change the year. */
export function YearBadge({ year, side, past, armed }: { year: number; side: Side; past: SharedValue<number>; armed: SharedValue<boolean> }) {
  const c = useColors();
  // Centred between the edge of the screen and the days, so it moves at half their speed.
  const place = useAnimatedStyle(() => {
    const gap = Math.max(0, past.value * side);
    const fill = pullFill(past.value, side);
    return { opacity: Math.min(1, Math.max(0, fill * 1.6 - 0.3)), transform: [{ translateX: -side * ((gap - space.side) / 2 - SIZE / 2) }, { scale: 0.6 + fill * 0.4 }] };
  });
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: withSpring(armed.value ? 1.1 : 1, { stiffness: 420, damping: 16, reduceMotion: ReduceMotion.System }) }] }));
  const arc = useAnimatedProps(() => {
    const fill = pullFill(past.value, side);
    return { strokeDashoffset: AROUND * (1 - fill), strokeOpacity: fill > 0.001 ? 1 : 0 };
  });
  return (
    <Animated.View pointerEvents="none" aria-hidden style={[styles.badge, side < 0 ? { left: 0 } : { right: 0 }, place]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.middle, pop]}>
        {/* Turned so the ring fills clockwise from the top. */}
        <View style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
          <Svg width={SIZE} height={SIZE}>
            <Circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={c.line} strokeWidth={RING} />
            <ArcCircle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke={c.accent} strokeWidth={RING} strokeLinecap="round" strokeDasharray={[AROUND, AROUND]} animatedProps={arc} />
          </Svg>
        </View>
        <Text variant="caption" color="ink" allowFontScaling={false} style={{ fontSize: 14, fontWeight: '600' }}>
          {year}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Level with the middle of the squares, below the month names.
  badge: { position: 'absolute', top: '50%', marginTop: 10 - SIZE / 2, width: SIZE, height: SIZE },
  middle: { alignItems: 'center', justifyContent: 'center' },
});
