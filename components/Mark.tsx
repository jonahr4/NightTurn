// The NightTurn mark: the asterisk, the note-in-the-margin motif the app has always used.
import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';
import { STAR_BOX, STAR_PATH } from '../lib/mark';
import { serif, space, useColors } from '../theme';
import { Text } from './Text';

export function Mark({ size = 28 }: { size?: number }) {
  const c = useColors();
  return (
    <Svg width={size} height={size} viewBox={STAR_BOX} aria-hidden>
      <Path d={STAR_PATH} fill={c.accent} />
    </Svg>
  );
}

export function Wordmark() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="NightTurn" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Mark size={20} />
      <Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 24 }} maxFontSizeMultiplier={1.3}>
        NightTurn
      </Text>
    </View>
  );
}
