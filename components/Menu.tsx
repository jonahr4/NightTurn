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
/** A plain command under the choices, such as "Clear filters". A danger one is drawn in red. */
export type MenuAction = { label: string; onPress: () => void; tone?: 'danger' };

/** Where the menu should sit for the view in `anchor`, measured on screen. */
function useMenuPlace(groups: MenuGroup[], actions: MenuAction[], head: boolean) {
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Placement | null>(null);
  const open = () =>
    anchor.current?.measureInWindow((x, y, width, height) => {
      setPlace(placeMenu({ x, y, width, height }, { width: screen.width, height: screen.height, top: insets.top, bottom: insets.bottom }, menuHeight(groups, actions.length, head), head ? MENU.holdWidth : MENU.minWidth));
    });
  return { anchor, place, open, close: () => setPlace(null) };
}

/**
 * The menu card itself: an optional heading (what the menu is about), then each group of choices
 * with a checkmark beside the one in use, then the plain commands. Shared by the pop-up buttons and
 * by the menus a long press opens, so every menu in the app looks the same.
 */
function MenuCard({ place, heading, groups, actions, onClose }: { place: Placement | null; heading?: string; groups: MenuGroup[]; actions: MenuAction[]; onClose: () => void }) {
  const c = useColors();
  const pick = (g: MenuGroup, v: string) => {
    haptic.select();
    onClose();
    if (v !== g.value) g.onChange(v);
  };
  return (
    <Modal visible={!!place} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <Pressable accessibilityLabel="Close the menu" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
      {place ? (
        <Animated.View
          entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}
          accessibilityViewIsModal
          style={[styles.card, { backgroundColor: c.raised, borderColor: c.line, left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }]}
        >
          <ScrollView bounces={false} contentContainerStyle={{ paddingVertical: MENU.pad }}>
            {heading ? (
              <>
                <Text variant="label" color="ink" weight="600" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} accessibilityRole="header" style={styles.heading}>
                  {heading}
                </Text>
                <View style={{ height: MENU.divider, backgroundColor: c.surface }} />
              </>
            ) : null}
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
            {actions.length ? <View style={{ height: groups.length ? MENU.divider : 0, backgroundColor: c.surface }} /> : null}
            {actions.map((a, i) => (
              <Press
                key={a.label}
                accessibilityLabel={a.label}
                onPress={() => {
                  onClose();
                  a.onPress();
                }}
                scale={1}
                style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}
              >
                <View style={styles.check} />
                <Text maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} color={a.tone === 'danger' ? 'bad' : 'accent'} weight="600" style={{ flex: 1 }}>
                  {a.label}
                </Text>
              </Press>
            ))}
          </ScrollView>
        </Animated.View>
      ) : null}
    </Modal>
  );
}

/**
 * A pop-up button: `children` is what the button shows. The menu opens anchored to it.
 */
export function Dropdown({ groups, action, children, label, style, active }: { groups: MenuGroup[]; action?: MenuAction | null; children: ReactNode; label: string; style?: StyleProp<ViewStyle>; active?: boolean }) {
  const c = useColors();
  const actions = action ? [action] : [];
  const menu = useMenuPlace(groups, actions, false);
  const open = () => {
    haptic.select();
    menu.open();
  };

  return (
    <View ref={menu.anchor} collapsable={false} style={style}>
      <Press accessibilityLabel={label} accessibilityHint="Opens a menu" accessibilityState={{ expanded: !!menu.place }} onPress={open} scale={0.98} style={[styles.button, { backgroundColor: c.surface, borderColor: active ? c.accent : c.line }]}>
        {children}
        <Icon name="updown" size={13} color={c.dim} weight="semibold" />
      </Press>
      <MenuCard place={menu.place} groups={groups} actions={actions} onClose={menu.close} />
    </View>
  );
}

/** What the thing a long press opens a menu on needs: spread it onto its Press. */
export type HoldProps = { onLongPress: () => void; delayLongPress: number; accessibilityActions: { name: string; label: string }[]; onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => void };

/**
 * A menu that opens when you press and hold something (a book on a shelf), the way iOS context
 * menus do. `children` gets the props to spread onto the thing being held; VoiceOver users get the
 * same menu as a "Show actions" action. The menu card is the same one the pop-up buttons open.
 */
export function HoldMenu({ heading, groups, actions, children, style }: { heading: string; groups: MenuGroup[]; actions: MenuAction[]; children: (hold: HoldProps) => ReactNode; style?: StyleProp<ViewStyle> }) {
  const menu = useMenuPlace(groups, actions, true);
  const open = () => {
    haptic.tap();
    menu.open();
  };
  const hold: HoldProps = {
    onLongPress: open,
    delayLongPress: HOLD_MS,
    accessibilityActions: [{ name: 'actions', label: 'Show actions' }],
    onAccessibilityAction: (e) => {
      if (e.nativeEvent.actionName === 'actions') open();
    },
  };
  return (
    <View ref={menu.anchor} collapsable={false} style={style}>
      {children(hold)}
      <MenuCard place={menu.place} heading={heading} groups={groups} actions={actions} onClose={menu.close} />
    </View>
  );
}

/** How long a press has to be held before its menu opens (iOS context menus open at about this). */
export const HOLD_MS = 400;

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
  heading: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xs, height: MENU.title },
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
