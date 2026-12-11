// Settings → Appearance → Custom: a base, an accent and a text strength.
import { View } from 'react-native';
import { setSetting } from '../lib/db/write';
import { act } from '../lib/store';
import type { AccentName, BaseTheme, CustomLook as Look, TextStrength } from '../lib/types';
import { radius, space, TARGET, useColors } from '../theme';
import { ACCENTS, customPalette, INK } from '../theme/custom';
import { palettes } from '../theme/tokens';
import { Segments } from './controls';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

const ACCENT_NAMES: Record<AccentName, string> = { orange: 'Orange', amber: 'Amber', rose: 'Rose', sage: 'Sage', blue: 'Blue', violet: 'Violet' };

export function CustomLook({ look }: { look: Look }) {
  const c = useColors();
  const save = (next: Partial<Look>) => act((db) => setSetting(db, 'custom', { ...look, ...next }));
  return (
    <View style={{ gap: space.md }}>
      <Text variant="label">Base</Text>
      <Segments<BaseTheme> label="Base" options={[['night', 'Night'], ['ember', 'Ember'], ['paper', 'Paper']]} value={look.base} onChange={(base) => save({ base })} />
      <Text variant="label">Accent</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Accent" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {ACCENTS.map((a) => {
          const on = a === look.accent;
          const color = customPalette(palettes, { ...look, accent: a }).accent;
          return (
            <Press key={a} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={ACCENT_NAMES[a]} onPress={() => save({ accent: a })} style={{ alignItems: 'center', gap: 4, minWidth: TARGET }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: color, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: on ? c.ink : 'transparent' }}>
                {on ? <Icon name="check" size={16} color={customPalette(palettes, look).onAccent} /> : null}
              </View>
              <Text variant="caption" color={on ? 'ink' : 'dim'}>
                {ACCENT_NAMES[a]}
              </Text>
            </Press>
          );
        })}
      </View>
      <Text variant="label">Text</Text>
      <Segments<TextStrength> label="Text strength" options={[['soft', 'Softer'], ['standard', 'Standard'], ['bright', 'Brighter']]} value={look.text} onChange={(text) => save({ text })} />
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', gap: space.sm }}>
        {(['soft', 'standard', 'bright'] as TextStrength[]).map((t) => (
          <View key={t} style={{ flex: 1, backgroundColor: c.surface, borderRadius: radius.control, paddingVertical: space.md, alignItems: 'center', borderWidth: 2, borderColor: t === look.text ? c.accent : 'transparent' }}>
            <Text variant="figure" style={{ color: INK[look.base][t] }}>
              Aa
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
