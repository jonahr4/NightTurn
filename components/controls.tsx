import SegmentedControl, { type SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import { forwardRef, type ComponentRef, type ComponentType, type ReactNode } from 'react';
import { Platform, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { segmentRadius } from '../lib/platform';
import { CHROME_SCALE, radius, space, TARGET, type, useColors, useFaces, useLight } from '../theme';
import { Icon, type IconName } from './Icon';
import { Press, type PressProps } from './Press';
import { Text } from './Text';
import { GLASS } from './glass';

// The package's class types do not satisfy React 19's JSX typing; its props do.
const Segmented = SegmentedControl as unknown as ComponentType<SegmentedControlProps>;

type ButtonProps = Omit<PressProps, 'children'> & { title: string; icon?: IconName; kind?: 'primary' | 'secondary' | 'text' | 'danger'; detail?: string };

export function Button({ title, icon, kind = 'secondary', detail, style, accessibilityLabel, ...rest }: ButtonProps) {
  const c = useColors();
  const fill = { primary: c.accent, secondary: c.raised, text: 'transparent', danger: 'transparent' }[kind];
  const ink = { primary: c.onAccent, secondary: c.ink, text: c.accent, danger: c.bad }[kind];
  return (
    <Press
      {...rest}
      accessibilityLabel={accessibilityLabel ?? (detail ? `${title}, ${detail}` : title)}
      style={[
        styles.button,
        { backgroundColor: fill },
        kind === 'primary' && { minHeight: 56, borderRadius: radius.action },
        kind === 'text' && { paddingHorizontal: space.sm },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={ink} weight="semibold" /> : null}
      <View style={{ alignItems: 'center', flexShrink: 1 }}>
        <Text maxFontSizeMultiplier={CHROME_SCALE} style={{ color: ink, textAlign: 'center' }} weight="600">
          {title}
        </Text>
        {detail ? (
          <Text variant="caption" maxFontSizeMultiplier={CHROME_SCALE} style={{ color: ink }}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Press>
  );
}

export function IconButton({ icon, label, onPress, filled, color, size = 20, disabled }: { icon: IconName; label: string; onPress: () => void; filled?: boolean; color?: string; size?: number; disabled?: boolean }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={label} onPress={onPress} disabled={disabled} style={[styles.iconButton, filled && { backgroundColor: c.raised }]}>
      <Icon name={icon} size={size} color={color} />
    </Press>
  );
}

export function Segments<T extends string | number>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  const c = useColors();
  const light = useLight();
  const pick = (e: { nativeEvent: { selectedSegmentIndex: number } }) => {
    haptic.select();
    onChange(options[e.nativeEvent.selectedSegmentIndex][0]);
  };
  // On liquid glass, iOS draws the control itself so it matches the tab bar.
  if (GLASS) {
    return <Segmented accessibilityLabel={label} values={options.map((o) => o[1])} selectedIndex={Math.max(0, options.findIndex((o) => o[0] === value))} onChange={pick} appearance={light ? 'light' : 'dark'} style={{ height: TARGET }} />;
  }
  // The native control paints its background colour on a square layer behind its own rounded
  // shape, which showed as a box at the corners. Clip it to the shape it draws.
  return (
    <View accessibilityLabel={label} style={{ borderRadius: segmentRadius(Platform.OS, Platform.Version, TARGET), overflow: 'hidden' }}>
      <Segmented
        values={options.map((o) => o[1])}
        selectedIndex={Math.max(0, options.findIndex((o) => o[0] === value))}
        onChange={pick}
        appearance={light ? 'light' : 'dark'}
        backgroundColor={c.surface}
        tintColor={c.raised}
        fontStyle={{ color: c.dim, fontSize: 13 }}
        activeFontStyle={{ color: c.ink, fontSize: 13, fontWeight: '600' }}
        style={{ height: TARGET }}
      />
    </View>
  );
}

/** A labelled on/off switch, set out like a Settings row. */
export function Toggle({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (on: boolean) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TARGET }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text>{label}</Text>
        {note ? <Text variant="caption">{note}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(on) => {
          haptic.select();
          onChange(on);
        }}
        trackColor={{ true: c.accent, false: c.raised }}
        ios_backgroundColor={c.raised}
      />
    </View>
  );
}

/** A horizontal row of choices when there are too many for a segmented control. */
export const Field = forwardRef<ComponentRef<typeof TextInput>, TextInputProps & { label: string; labelHidden?: boolean; hint?: string; error?: string; trailing?: ReactNode; /** Grow into the height left over, for a long text. */ fill?: boolean }>(function Field(
  { label, labelHidden, hint, error, trailing, fill, style, multiline, ...rest },
  ref,
) {
  const c = useColors();
  const light = useLight();
  const { body } = useFaces();
  return (
    <View style={[{ gap: space.xs }, fill && { flexGrow: 1 }]}>
      {/* Hidden, it is still what a screen reader calls the input. */}
      {labelHidden ? null : <Text variant="label">{label}</Text>}
      <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.sm }, fill && { flexGrow: 1, alignItems: 'stretch' }]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={c.dim}
          selectionColor={c.accent}
          keyboardAppearance={light ? 'light' : 'dark'}
          multiline={multiline}
          {...rest}
          style={[styles.input, type.body, body ? { fontFamily: body } : null, { lineHeight: undefined, color: c.ink, backgroundColor: c.surface, borderColor: error ? c.bad : c.line }, multiline && { minHeight: 132, paddingTop: space.md, textAlignVertical: 'top' }, style]}
        />
        {trailing}
      </View>
      {error ? (
        <Text variant="caption" color="bad" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption">{hint}</Text>
      ) : null}
    </View>
  );
});

/**
 * A search box that sits in a row of buttons: the same height, corner and outline as the pop-up
 * buttons beside it, with a magnifier in place of a label above it.
 */
export function SearchBox({ label, style, ...rest }: TextInputProps & { label: string }) {
  const c = useColors();
  const light = useLight();
  const { body } = useFaces();
  return (
    <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.line }, style]}>
      <Icon name="search" size={16} color={c.dim} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={c.dim}
        selectionColor={c.accent}
        keyboardAppearance={light ? 'light' : 'dark'}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        {...rest}
        // The box draws the outline; on web the input's own focus ring would sit inside it.
        style={[type.body, body ? { fontFamily: body } : null, { flex: 1, minHeight: 46, lineHeight: undefined, color: c.ink, paddingVertical: 0 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
      />
    </View>
  );
}

export function Stars({ rating, onChange, size = 28 }: { rating: number; onChange?: (n: number) => void; size?: number }) {
  const c = useColors();
  if (!onChange) {
    if (!rating) return null;
    return (
      <View style={{ flexDirection: 'row', gap: 2 }} accessible accessibilityLabel={`Rated ${rating} of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Icon key={n} name={n <= rating ? 'star' : 'starOutline'} size={13} color={n <= rating ? c.accent : c.dim} />
        ))}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Press
          key={n}
          accessibilityLabel={n === rating ? `Clear rating of ${n} stars` : `Rate ${plural(n, 'star')}`}
          accessibilityState={{ selected: n <= rating }}
          onPress={() => {
            haptic.select();
            onChange(n === rating ? 0 : n);
          }}
          style={{ alignItems: 'center' }}
        >
          <Icon name={n <= rating ? 'star' : 'starOutline'} size={size} color={n <= rating ? c.accent : c.dim} />
        </Press>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.control },
  iconButton: { width: TARGET, height: TARGET, borderRadius: TARGET / 2, alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, borderRadius: radius.control, borderWidth: 1, paddingHorizontal: space.md },
  // On web an input is otherwise never narrower than its own default width.
  input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: radius.control, borderWidth: 1, paddingHorizontal: space.md },
});
