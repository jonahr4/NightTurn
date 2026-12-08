// Loading and error states for the parts of the app that need the network.
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { radius, space, useColors } from '../theme';
import { Button } from './controls';
import { Text } from './Text';

/** Rows shaped like the book cards that are coming. */
export function Loading({ label, rows = 3 }: { label: string; rows?: number }) {
  const c = useColors();
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true, undefined, ReduceMotion.System);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ opacity: pulse.value }));
  const block = (width: number | `${number}%`, height: number) => <View style={{ width, height, borderRadius: radius.cover, backgroundColor: c.raised }} />;
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={{ gap: space.lg }}>
      <Text variant="caption">{label}</Text>
      {Array.from({ length: rows }, (_, i) => (
        <Animated.View key={i} style={[{ flexDirection: 'row', gap: space.md }, style]}>
          {block(52, 78)}
          <View style={{ flex: 1, gap: space.sm, paddingTop: space.xs }}>
            {block('70%', 16)}
            {block('45%', 12)}
            {block('55%', 12)}
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

export function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={{ gap: space.md, alignItems: 'center', paddingVertical: space.lg }}>
      <Text color="dim" center>
        {message}
      </Text>
      <Button title="Try again" onPress={onRetry} />
    </View>
  );
}
