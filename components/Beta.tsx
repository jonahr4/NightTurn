// The small tag on everything worked out in words, while words a minute is new.
import { View } from 'react-native';
import { CHROME_SCALE, radius, useColors } from '../theme';
import { Text } from './Text';

export function Beta() {
  const c = useColors();
  return (
    <View accessible accessibilityLabel="Beta" style={{ alignSelf: 'center', borderWidth: 1, borderColor: c.accent, borderRadius: radius.control, paddingHorizontal: 6, paddingVertical: 1 }}>
      <Text variant="caption" color="accent" weight="600" maxFontSizeMultiplier={CHROME_SCALE} style={{ fontSize: 11, lineHeight: 15, letterSpacing: 0.6 }}>
        BETA
      </Text>
    </View>
  );
}
