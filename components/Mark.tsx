// The NightTurn mark: the crescent rising behind an open book, from the app icon (#21).
import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';
import { BOOK_OUTLINE_PATHS, MOON_BOX, MOON_PATH, PAGE_PATHS } from '../lib/mark';
import { serif, space, useColors } from '../theme';
import { Text } from './Text';

/** Moon in the accent, pages in ink, the gap between them in the screen background. */
export function Mark({ size = 28 }: { size?: number }) {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox={MOON_BOX} aria-hidden>
      <Path d={MOON_PATH} fill={c.accent} />
      {BOOK_OUTLINE_PATHS.map((d) => (
        <Path key={d} d={d} fill={c.bg} />
      ))}
      {PAGE_PATHS.map((d) => (
        <Path key={d} d={d} fill={c.ink} />
      ))}
    </Svg>
  );
}

export function Wordmark() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="NightTurn" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Mark size={26} />
      <Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 24 }} maxFontSizeMultiplier={1.3}>
        NightTurn
      </Text>
    </View>
  );
}
