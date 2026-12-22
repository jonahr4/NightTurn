// Pop-up menus. A button says what it sets and what it is set to; tapping it opens a small card
// over the page with the choices, a checkmark beside the one in use, the way iOS pop-up buttons
// work. Picking a choice or tapping outside closes it. One look for every menu in the app.
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../lib/haptics';
import { MENU, menuHeight, placeMenu, type Placement } from '../lib/menu';
import { CHROME_SCALE, radius, space, useColors } from '../theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

/** One set of choices in a menu. A menu can hold several, each with its own value (Sort by, then Order). */
export type MenuGroup = { title?: string; options: [string, string][]; value: string | null; onChange: (v: string) => void };
/** A plain command under the choices, such as "Clear filters". */
export type MenuAction = { label: string; onPress: () => void };

/**
 * A pop-up button: `children` is what the button shows. The menu opens anchored to it.
 */
export function Dropdown({ groups, action, children, label, style, active }: { groups: MenuGroup[]; action?: MenuAction | null; children: ReactNode; label: string; style?: StyleProp<ViewStyle>; active?: boolean }) {
  const c = useColors();
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Placement | null>(null);

  const open = () => {
    haptic.select();
    anchor.current?.measureInWindow((x, y, width, height) => {
      setPlace(placeMenu({ x, y, width, height }, { width: screen.width, height: screen.height, top: insets.top, bottom: insets.bottom }, menuHeight(groups, action ? 1 : 0)));
    });
  };
  const close = () => setPlace(null);
  const pick = (g: MenuGroup, v: string) => {
    haptic.select();
    close();
    g.onChange(v);
  };

  return (
    <View ref={anchor} collapsable={false} style={style}>
      <Press accessibilityLabel={label} accessibilityHint="Opens a menu" accessibilityState={{ expanded: !!place }} onPress={open} scale={0.98} style={[styles.button, { backgroundColor: c.surface, borderColor: active ? c.accent : c.line }]}>
        {children}
        <Icon name="updown" size={13} color={c.dim} weight="semibold" />
      </Press>
      <Modal visible={!!place} transparent animationType="none" onRequestClose={close} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
        <Pressable accessibilityLabel="Close the menu" onPress={close} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
        {place ? (
          <Animated.View
            entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}
            accessibilityViewIsModal
            style={[styles.card, { backgroundColor: c.raised, borderColor: c.line, left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }]}
          >
            <ScrollView bounces={false} contentContainerStyle={{ paddingVertical: MENU.pad }}>
              {groups.map((g, gi) => (
                <View key={g.title ?? gi} accessibilityRole="radiogroup" accessibilityLabel={g.title}>
                  {gi > 0 ? <View style={{ height: MENU.divider, backgroundColor: c.surface }} /> : null}
                  {g.title ? (
                    <Text variant="caption" maxFontSizeMultiplier={CHROME_SCALE} style={styles.title}>
                      {g.title}
                    </Text>
                  ) : null}
                  {g.options.map(([id, text], i) => {
                    const on = id === g.value;
                    return (
                      <Press key={id} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={text} onPress={() => pick(g, id)} scale={1} style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
                        <View style={styles.check}>{on ? <Icon name="check" size={15} color={c.accent} weight="semibold" /> : null}</View>
                        <Text maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} weight={on ? '600' : undefined} style={{ flex: 1 }}>
                          {text}
                        </Text>
                      </Press>
                    );
                  })}
                </View>
              ))}
              {action ? (
                <>
                  <View style={{ height: MENU.divider, backgroundColor: c.surface }} />
                  <Press accessibilityLabel={action.label} onPress={() => { close(); action.onPress(); }} scale={1} style={styles.option}>
                    <View style={styles.check} />
                    <Text maxFontSizeMultiplier={CHROME_SCALE} color="accent" weight="600" style={{ flex: 1 }}>
                      {action.label}
                    </Text>
                  </Press>
                </>
              ) : null}
            </ScrollView>
          </Animated.View>
        ) : null}
      </Modal>
    </View>
  );
}

/** What a pop-up button shows: its name, quiet, then the value in use. */
export function MenuFace({ label, value }: { label: string; value: string }) {
  return (
    <>
      <Text variant="label" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1}>
        {label}
      </Text>
      <Text maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} weight="600" style={{ flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </>
  );
}

/** A single pick (a book, a year) as one full-width pop-up button. */
export function MenuPicker<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T | null; onChange: (v: T) => void }) {
  const current = options.find(([id]) => id === value)?.[1] ?? '';
  return (
    <Dropdown label={`${label}: ${current}`} groups={[{ options, value, onChange: (v) => onChange(v as T) }]}>
      <MenuFace label={label} value={current} />
    </Dropdown>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.lg, borderRadius: radius.control, borderWidth: 1 },
  card: { position: 'absolute', borderRadius: radius.menu, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  title: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xs, height: MENU.title },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: MENU.row, paddingHorizontal: space.md, borderRadius: 0 },
  check: { width: 20, alignItems: 'center' },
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
