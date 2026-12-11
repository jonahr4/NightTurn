// How long a session ran, on the iOS countdown wheel (the Timer app's picker). Tap the row to
// open it. The wheel holds hours and minutes; seconds already there stay unless it moves.
import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { fromWheel, toWheel } from '../lib/duration';
import { clock, duration } from '../lib/format';
import { haptic } from '../lib/haptics';
import { useStore } from '../lib/store';
import { space, TARGET, useColors } from '../theme';
import { Button } from './controls';
import { DurationText, type DurationProps } from './DurationText';
import { Press } from './Press';
import { Text } from './Text';

export function DurationField(props: DurationProps) {
  const c = useColors();
  const theme = useStore((s) => s.lib.settings.theme);
  const [open, setOpen] = useState(false);
  const { label, seconds, onChange, hint, placeholder = 'Untimed' } = props;
  if (Platform.OS !== 'ios') return <DurationText {...props} />;
  return (
    <View style={{ gap: space.xs }}>
      <Press
        accessibilityLabel={`${label}: ${seconds ? duration(seconds) : placeholder}. ${open ? 'Close the picker' : 'Change it'}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptic.select();
          setOpen(!open);
        }}
        scale={0.985}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: TARGET, gap: space.md }}
      >
        <Text variant="label">{label}</Text>
        <View style={{ backgroundColor: c.raised, borderRadius: 8, paddingHorizontal: space.md, paddingVertical: space.xs }}>
          <Text variant="heading" color={open ? 'accent' : seconds ? 'ink' : 'dim'}>
            {seconds ? clock(seconds) : placeholder}
          </Text>
        </View>
      </Press>
      {open ? (
        // The native wheel sizes itself (about 310pt wide), so on its own it sits at the left edge
        // of the column. Center it, and its "Make it untimed", on any screen width.
        <View style={{ alignItems: 'center' }}>
          <DateTimePicker
            accessibilityLabel={`${label}, hours and minutes`}
            value={toWheel(seconds)}
            mode="countdown"
            display="spinner"
            minuteInterval={1}
            themeVariant={theme === 'paper' ? 'light' : 'dark'}
            textColor={c.ink}
            onValueChange={(_, date) => date && onChange(fromWheel(date, seconds))}
          />
          {seconds != null ? <Button kind="text" title="Make it untimed" onPress={() => onChange(null)} /> : null}
        </View>
      ) : null}
      {hint ? <Text variant="caption">{hint}</Text> : null}
    </View>
  );
}
