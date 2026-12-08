// The system date picker.
import DateTimePicker from '@react-native-community/datetimepicker';
import { View } from 'react-native';
import { dayOf } from '../lib/dates';
import { useStore } from '../lib/store';
import { space, TARGET, useColors } from '../theme';
import { Text } from './Text';

const toDate = (day: string) => new Date(`${day}T12:00:00`);

export function DateField({ label, value, onChange, min, max }: { label: string; value: string; onChange: (day: string) => void; min?: string; max?: string }) {
  const c = useColors();
  const theme = useStore((s) => s.lib.settings.theme);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TARGET, gap: space.md }}>
      <Text variant="label">{label}</Text>
      <DateTimePicker
        accessibilityLabel={label}
        value={toDate(value || dayOf())}
        mode="date"
        display="compact"
        themeVariant={theme === 'paper' ? 'light' : 'dark'}
        accentColor={c.accent}
        minimumDate={min ? toDate(min) : undefined}
        maximumDate={max ? toDate(max) : undefined}
        onValueChange={(_, date) => date && onChange(dayOf(date))}
      />
    </View>
  );
}
