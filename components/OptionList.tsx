// Menus as lists, not chips: a row says what it sets and what it is set to; tapping it opens the
// choices underneath as plain rows with a checkmark on the one in use. Modelled on how Letterboxd
// sorts and filters a list of films. Only the shape is borrowed; the look is the app's own.
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { haptic } from '../lib/haptics';
import { space, useColors } from '../theme';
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
    <Animated.View entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)} style={{ paddingLeft: space.md, paddingBottom: space.xs }}>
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

/** A row and its choices together, for a single pick (a book, a year). Open and closed by the caller. */
export function MenuPicker<T extends string>({ label, options, value, onChange, open, onToggle, first }: { label: string; options: [T, string][]; value: T | null; onChange: (v: T) => void; open: boolean; onToggle: () => void; first?: boolean }) {
  const current = options.find(([id]) => id === value)?.[1] ?? '';
  return (
    <View>
      <MenuRow label={label} value={current} open={open} onPress={onToggle} first={first} />
      {open ? <OptionList options={options} value={value} onChange={(v) => { onChange(v); onToggle(); }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingVertical: space.sm },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44, paddingVertical: space.xs },
});

/** Subjects as a line of plain links ("Science fiction · Mars · Survival"), each opening Discover. */
export function TagLinks({ label, tags, onPress }: { label: string; tags: string[]; onPress: (tag: string) => void }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: space.xs }}>
        {tags.map((t, i) => (
          <View key={t} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {i ? (
              <Text color="dim" aria-hidden>
                {'  ·  '}
              </Text>
            ) : null}
            <Press accessibilityRole="link" accessibilityLabel={`Find more ${t} in Discover`} onPress={() => onPress(t)} hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }} style={{ minHeight: 0, minWidth: 0 }}>
              <Text color="accent">{t}</Text>
            </Press>
          </View>
        ))}
      </View>
    </View>
  );
}
