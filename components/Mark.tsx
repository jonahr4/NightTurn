// The Marginalia mark: a capital M with an asterisk, like a note in a margin.
import Svg, { Path } from 'react-native-svg';
import { View } from 'react-native';
import { M_PATH, STAR_PATH } from '../lib/mark';
import { serif, space, useColors } from '../theme';
import { Text } from './Text';

export function Mark({ size = 28 }: { size?: number }) {
  const c = useColors();
  return (
    <Svg width={size * (853 / 560)} height={size} viewBox="125 175 853 560" accessibilityElementsHidden>
      <Path d={M_PATH} fill={c.ink} />
      <Path d={STAR_PATH} fill={c.accent} />
    </Svg>
  );
}

export function Wordmark() {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="Marginalia" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Mark size={20} />
      <Text style={{ fontFamily: serif, fontSize: 18, lineHeight: 24 }} maxFontSizeMultiplier={1.3}>
        Marginalia
      </Text>
    </View>
  );
}
