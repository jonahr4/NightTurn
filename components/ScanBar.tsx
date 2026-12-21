// A bar of light sweeping down a photographed page while its words are counted.
// With Reduce Motion on, the page dims instead and nothing moves.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '../theme';

const GLOW = 56;

export function ScanBar() {
  const c = useColors();
  const still = useReducedMotion();
  const [height, setHeight] = useState(0);
  const y = useSharedValue(0);
  useEffect(() => {
    if (!height || still) return;
    y.value = 0;
    y.value = withRepeat(withTiming(height, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [height, still, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value - GLOW }] }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
      {still || !height ? null : (
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: GLOW + 3 }, style]}>
          <Svg width="100%" height={GLOW}>
            <Defs>
              <LinearGradient id="glow" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={c.accent} stopOpacity="0" />
                <Stop offset="1" stopColor={c.accent} stopOpacity="0.45" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height={GLOW} fill="url(#glow)" />
          </Svg>
          <View style={{ height: 3, backgroundColor: c.accent }} />
        </Animated.View>
      )}
    </View>
  );
}
