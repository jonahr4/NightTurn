// The badges already earned, as a grid of medals. Tapping one opens its story.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { badgeLabel } from '../lib/badges';
import { shortDate } from '../lib/dates';
import type { Earned } from '../lib/trends';
import { space } from '../theme';
import { Button } from './controls';
import { Medal } from './Medal';
import { Press } from './Press';
import { Text } from './Text';

const FIRST = 6;

export function Badges({ list }: { list: Earned[] }) {
  const router = useRouter();
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, FIRST);
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg }}>
        {shown.map((b, i) => (
          <Animated.View key={b.id} entering={FadeIn.delay(Math.min(i, FIRST) * 50).reduceMotion(ReduceMotion.System)} style={{ width: '33.33%', alignItems: 'center' }}>
            <Press
              accessibilityLabel={`${b.text}, ${shortDate(b.date)}. Opens the badge`}
              onPress={() => router.push(`/badge/${encodeURIComponent(b.id)}`)}
              style={{
                alignItems: 'center',
                gap: space.xs,
                paddingHorizontal: space.xs,
                minHeight: 0,
              }}
            >
              <Medal badge={b} />
              <Text variant="label" center numberOfLines={2} style={{ marginTop: space.xs }}>
                {badgeLabel(b)}
              </Text>
              <Text variant="caption" center>
                {shortDate(b.date)}
              </Text>
            </Press>
          </Animated.View>
        ))}
      </View>
      {list.length > FIRST ? <Button kind="text" title={all ? 'Fewer' : `All ${list.length} badges`} onPress={() => setAll(!all)} /> : null}
    </View>
  );
}
