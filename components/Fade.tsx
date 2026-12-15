// The page dissolving into a pinned bar: under the top bar, and above anything pinned at the bottom.
// The one gradient in the app, and on purpose: a fade into the background, not decoration.
import { LinearGradient } from 'expo-linear-gradient';
import type { StyleProp, ViewStyle } from 'react-native';
import { useColors } from '../theme';

export const FADE = 28;

/** The page colour with an alpha. Palettes are #rgb or #rrggbb. */
function withAlpha(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((d) => d + d).join('') : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return [r, g, b].some(Number.isNaN) ? hex : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** `solid` is the edge that touches the bar: 'top' under a top bar, 'bottom' above a bottom one. */
export function Fade({ solid, height = FADE, style }: { solid: 'top' | 'bottom'; height?: number; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <LinearGradient
      pointerEvents="none"
      colors={[withAlpha(c.bg, 1), withAlpha(c.bg, 0.8), withAlpha(c.bg, 0)]}
      locations={[0, 0.45, 1]}
      start={{ x: 0, y: solid === 'top' ? 0 : 1 }}
      end={{ x: 0, y: solid === 'top' ? 1 : 0 }}
      dither
      style={[{ height }, style]}
    />
  );
}
