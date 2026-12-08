// Every touchable: spring scale on press, a role, and at least 44pt.
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { TARGET } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const spring = { mass: 0.4, stiffness: 420, damping: 24, reduceMotion: ReduceMotion.System };

export type PressProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number };

export function Press({ style, scale = 0.97, disabled, onPressIn, onPressOut, ...rest }: PressProps) {
  const pressed = useSharedValue(0);
  const resting = disabled ? 0.4 : 1;
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 1 - pressed.value * (1 - scale) }], opacity: resting - pressed.value * 0.2 }), [resting, scale]);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        pressed.value = withSpring(1, spring);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = withSpring(0, spring);
        onPressOut?.(e);
      }}
      style={[{ minHeight: TARGET, minWidth: TARGET, justifyContent: 'center' }, style, animated]}
    />
  );
}
