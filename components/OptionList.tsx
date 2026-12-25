// The Books sort and filter panel (PR #40 round 1, brought back in round 4): a row says what it
// sets and what it is set to; tapping it opens the choices underneath as plain rows with a
// checkmark on the one in use. Modelled on how Letterboxd sorts and filters a list of films.
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { haptic } from '../lib/haptics';
import { space, useColors } from '../theme';
import { entrance } from './entrance';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

/** One setting: its name on the left, its current value on the right, a chevron that turns when open. */
export function MenuRow({ label, value, open, onPress, first }: { label: string; value: string; open: boolean; onPress: () => void; first?: boolean }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={`${label}: ${value}`} accessibilityState={{ expanded: open }} onPress={() => { haptic.select(); onPress(); }} scale={0.99} style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <Text variant="label" color={open ? 'accent' : 'dim'} numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </Text>
      <Icon name={open ? 'up' : 'down'} size={12} color={c.dim} />
    </Press>
  );
}

/** The choices for one setting, a checkmark on the one in use. `note` adds a line under a choice. */
export function OptionList<T extends string>({ options, value, onChange, note }: { options: [T, string][]; value: T | null; onChange: (v: T) => void; note?: (v: T) => ReactNode }) {
  const c = useColors();
  return (
    <Animated.View entering={entrance(FadeIn.duration(160).reduceMotion(ReduceMotion.System))} style={{ paddingLeft: space.md, paddingBottom: space.xs }}>
      {options.map(([id, label]) => {
        const on = id === value;
        const extra = on && note ? note(id) : null;
        return (
          <Press key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={() => { haptic.select(); onChange(id); }} scale={0.99} style={styles.option}>
            <View style={{ flex: 1 }}>
              <Text color={on ? 'accent' : 'ink'} weight={on ? '600' : undefined}>
                {label}
              </Text>
              {extra ? <Text variant="caption">{extra}</Text> : null}
            </View>
            <View style={{ width: 20, alignItems: 'center' }}>{on ? <Icon name="check" size={15} color={c.accent} weight="semibold" /> : null}</View>
          </Press>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingVertical: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, paddingVertical: space.xs },
});
