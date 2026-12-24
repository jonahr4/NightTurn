// The system date picker.
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, View } from 'react-native';
import { dayOf, longDate } from '../lib/dates';
import { space, TARGET, useColors, useLight } from '../theme';
import { Press } from './Press';
import { Text } from './Text';

const toDate = (day: string) => new Date(`${day}T12:00:00`);

export function DateField({ label, value, onChange, min, max }: { label: string; value: string; onChange: (day: string) => void; min?: string; max?: string }) {
  const c = useColors();
  const light = useLight();
  const day = value || dayOf();
  // Android has no inline picker: the component opens the dialog whenever it renders, so every
  // keystroke elsewhere on the sheet would bring it back. There the date is a row that opens the
  // dialog when tapped. (Android only runs the end-to-end tests; iOS keeps the compact picker.)
  if (Platform.OS === 'android') {
    const open = () =>
      DateTimePickerAndroid.open({
        value: toDate(day),
        mode: 'date',
        minimumDate: min ? toDate(min) : undefined,
        maximumDate: max ? toDate(max) : undefined,
        onValueChange: (_, date) => date && onChange(dayOf(date)),
      });
    return (
      <Press accessibilityRole="button" accessibilityLabel={`${label}: ${longDate(day)}`} onPress={open} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TARGET, gap: space.md }}>
        <Text variant="label">{label}</Text>
        <Text color="accent">{longDate(day)}</Text>
      </Press>
    );
  }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TARGET, gap: space.md }}>
      <Text variant="label">{label}</Text>
      <DateTimePicker
        accessibilityLabel={label}
        value={toDate(day)}
        mode="date"
        display="compact"
        themeVariant={light ? 'light' : 'dark'}
        accentColor={c.accent}
        minimumDate={min ? toDate(min) : undefined}
        maximumDate={max ? toDate(max) : undefined}
        onValueChange={(_, date) => date && onChange(dayOf(date))}
      />
    </View>
  );
}
