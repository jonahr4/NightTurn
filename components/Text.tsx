import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { maxScale, type, useColors, useFaces, type Colors } from '../theme';

export type Variant = keyof typeof type;
/** Variants set in the display face; the rest take the body face. */
const DISPLAY: Variant[] = ['timer', 'display', 'figure', 'title', 'heading'];
type Props = TextProps & { variant?: Variant; color?: keyof Colors; center?: boolean; weight?: TextStyle['fontWeight'] };

export function Text({ variant = 'body', color, center, weight, style, ...rest }: Props) {
  const colors = useColors();
  const faces = useFaces();
  const family = DISPLAY.includes(variant) ? faces.display : faces.body;
  const quiet = variant === 'label' || variant === 'caption';
  return (
    <RNText
      maxFontSizeMultiplier={maxScale[variant]}
      {...rest}
      style={[type[variant], { color: colors[color ?? (quiet ? 'dim' : 'ink')] }, family ? { fontFamily: family } : null, center && { textAlign: 'center' }, weight && { fontWeight: weight }, style]}
    />
  );
}
