import { View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import type { RecapLine } from '../lib/insights';
import { space, useColors } from '../theme';
import { Icon } from './Icon';
import { Text } from './Text';

/** What a session changed. Records get the asterisk. */
export function RecapLines({ lines }: { lines: RecapLine[] }) {
  const c = useColors();
  return (
    <View style={{ gap: space.md }}>
      {lines.map((l, i) => (
        <Animated.View key={l.text} entering={FadeInDown.delay(i * 70).duration(220).reduceMotion(ReduceMotion.System)} style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ width: 18, paddingTop: 4 }}>{l.tone === 'record' ? <Icon name="asterisk" size={16} color={c.accent} /> : null}</View>
          <Text style={{ flex: 1 }} color={l.tone === 'record' ? 'accent' : l.tone === 'good' ? 'good' : l.tone === 'bad' ? 'bad' : 'ink'}>
            {l.text}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}
