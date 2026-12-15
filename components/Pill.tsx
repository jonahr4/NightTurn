// A small pill switch: two or three short choices, the chosen one on an accent thumb that
// slides across. Used where a full-width segmented control would be too heavy.
import { GlassView } from 'expo-glass-effect';
import { View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { haptic } from '../lib/haptics';
import { useColors, useLight } from '../theme';
import { Press } from './Press';
import { Text } from './Text';
import { GLASS } from './glass';

const H = 32;
const PAD = 3;
/** Every choice is the same width, so the thumb only has to slide. */
const SEG = 70;
/** Height inside the 1pt border and the padding. */
const IN = H - 2 - PAD * 2;
const spring = { mass: 0.5, stiffness: 320, damping: 26, reduceMotion: ReduceMotion.System };

export function Pill<T extends string>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  const c = useColors();
  const light = useLight();
  const Track = GLASS ? GlassView : View;
  const index = Math.max(0, options.findIndex((o) => o[0] === value));
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(index * SEG, spring) }] }));
  return (
    <Track
      {...(GLASS ? { colorScheme: light ? 'light' : 'dark' } : null)}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', height: H, borderRadius: H / 2, padding: PAD, backgroundColor: GLASS ? undefined : c.surface, borderWidth: 1, borderColor: c.line, alignSelf: 'flex-start' }}
    >
      <Animated.View style={[{ position: 'absolute', top: PAD, left: PAD, width: SEG, height: IN, borderRadius: IN / 2, backgroundColor: c.accent }, thumb]} />
      {options.map(([id, text]) => {
        const on = id === value;
        return (
          <Press
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={text}
            hitSlop={{ top: 6, bottom: 6 }}
            scale={0.94}
            onPress={() => {
              if (on) return;
              haptic.select();
              onChange(id);
            }}
            style={{ minHeight: IN, height: IN, minWidth: 0, width: SEG, alignItems: 'center' }}
          >
            <Text variant="label" color={on ? 'onAccent' : 'dim'} allowFontScaling={false} style={{ fontSize: 13, fontWeight: on ? '600' : '500' }}>
              {text}
            </Text>
          </Press>
        );
      })}
    </Track>
  );
}
