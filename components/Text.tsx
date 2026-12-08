import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { maxScale, type, useColors, type Colors } from '../theme';

export type Variant = keyof typeof type;
type Props = TextProps & { variant?: Variant; color?: keyof Colors; center?: boolean; weight?: TextStyle['fontWeight'] };

export function Text({ variant = 'body', color, center, weight, style, ...rest }: Props) {
  const colors = useColors();
  const quiet = variant === 'label' || variant === 'caption';
  return (
    <RNText
      maxFontSizeMultiplier={maxScale[variant]}
      {...rest}
      style={[type[variant], { color: colors[color ?? (quiet ? 'dim' : 'ink')] }, center && { textAlign: 'center' }, weight && { fontWeight: weight }, style]}
    />
  );
}
