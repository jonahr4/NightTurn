// Browser preview only.
import { createElement } from 'react';
import { View } from 'react-native';
import { radius, space, TARGET, useColors } from '../theme';
import { Text } from './Text';

export function DateField({ label, value, onChange, min, max }: { label: string; value: string; onChange: (day: string) => void; min?: string; max?: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TARGET, gap: space.md }}>
      <Text variant="label">{label}</Text>
      {createElement('input', {
        type: 'date',
        value,
        min,
        max,
        'aria-label': label,
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        style: { background: c.raised, color: c.ink, border: 0, borderRadius: radius.control, padding: 10, font: 'inherit', colorScheme: 'dark' },
      })}
    </View>
  );
}
