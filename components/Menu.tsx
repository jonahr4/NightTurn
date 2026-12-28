// Pop-up menus. A button says what it sets and what it is set to; tapping it opens a small card
// over the page with the choices, a checkmark beside the one in use, the way iOS pop-up buttons
// work. Picking a choice or tapping outside closes it. One look for every menu in the app.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '../lib/haptics';
import { MENU, menuHeight, placeMenu, type Box, type Placement } from '../lib/menu';
import { CHROME_SCALE, radius, space, useColors } from '../theme';
import { StillCovers } from './Cover';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

/** One set of choices in a menu. A menu can hold several, each with its own value (Sort by, then Order). */
export type MenuGroup = { title?: string; options: [string, string][]; value: string | null; onChange: (v: string) => void };
/** A plain command under the choices, such as "Clear filters". A danger one is drawn in red. */
export type MenuAction = { label: string; onPress: () => void; tone?: 'danger' };
/** One line of an action menu: a checkmark when it already applies, a chevron when it opens a page. `says` is what VoiceOver reads. */
export type MenuItem = { label: string; says: string; on: boolean; opens?: boolean; onPress: () => void };

// The card fades in on iOS. On Android a layout animation inside a Modal sometimes never runs and
// leaves the card at zero opacity, out of sight and out of the accessibility tree (seen on the
// end-to-end emulator: a hold lifted the book with no menu), so there it simply appears.
const CARD_IN = Platform.OS === 'android' ? undefined : FadeIn.duration(140).reduceMotion(ReduceMotion.System);

/** Where the menu should sit for the view in `anchor`, measured on screen. */
function useMenuPlace(groups: { title?: string; options: unknown[] }[], actions: MenuAction[], head: boolean, from: 'auto' | 'left' = 'auto', liftY: number = MENU.lift) {
  const anchor = useRef<ComponentRef<typeof View>>(null);
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Placement | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const open = () =>
    anchor.current?.measureInWindow((x, y, width, height) => {
      // A held item is lifted onto a card a little bigger than itself; the menu clears that card.
      const lift = head ? MENU.lift : 0;
      const up = head ? liftY : 0;
      setBox({ x, y, width, height });
      setPlace(placeMenu({ x: x - lift, y: y - up, width: width + lift * 2, height: height + up * 2 }, { width: screen.width, height: screen.height, top: insets.top, bottom: insets.bottom }, menuHeight(groups, actions.length, head), head ? MENU.holdWidth : MENU.minWidth, from));
    });
  return { anchor, place, box, open, close: () => setPlace(null) };
}

/**
 * The menu card itself: an optional heading (what the menu is about), then each group of choices
 * with a checkmark beside the one in use, then the plain commands. Shared by the pop-up buttons and
 * by the menus a long press opens, so every menu in the app looks the same.
 */
function MenuCard({ place, heading, groups, actions, items = [], onClose, lifted, over }: { place: Placement | null; heading?: { title: string; sub?: string }; groups: MenuGroup[]; actions: MenuAction[]; items?: MenuItem[]; onClose: () => void; lifted?: { box: Box | null; node: ReactNode; liftY: number }; over?: { box: Box | null; node: ReactNode } }) {
  const c = useColors();
  const pick = (g: MenuGroup, v: string) => {
    haptic.select();
    onClose();
    if (v !== g.value) g.onChange(v);
  };
  return (
    <Modal visible={!!place} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
      <Pressable accessibilityLabel="Close the menu" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.28)' }]} />
      {place && lifted?.box ? <Lifted box={lifted.box} liftY={lifted.liftY}>{lifted.node}</Lifted> : null}
      {place && over?.box ? <View style={{ position: 'absolute', left: over.box.x, top: over.box.y, width: over.box.width, height: over.box.height }}>{over.node}</View> : null}
      {place ? (
        <Animated.View
          entering={CARD_IN}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={[styles.card, { backgroundColor: c.raised, borderColor: c.line, left: place.left, width: place.width, top: place.top, bottom: place.bottom, maxHeight: place.maxHeight }]}
        >
          <ScrollView bounces={false} contentContainerStyle={{ paddingVertical: MENU.pad }}>
            {heading ? (
              <>
                {/* The book's title, set like a title, so it is clear which book these are for. */}
                <View accessible accessibilityRole="header" accessibilityLabel={heading.sub ? `${heading.title}, ${heading.sub}` : heading.title} style={styles.heading}>
                  <Text variant="heading" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1}>
                    {heading.title}
                  </Text>
                  {heading.sub ? (
                    <Text variant="caption" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1}>
                      {heading.sub}
                    </Text>
                  ) : null}
                </View>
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
            {items.map((a, i) => (
              <Press
                key={a.label}
                accessibilityLabel={a.says}
                accessibilityState={{ selected: a.on }}
                onPress={() => {
                  onClose();
                  a.onPress();
                }}
                scale={1}
                style={[styles.option, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}
              >
                <View style={styles.check}>{a.on ? <Icon name="check" size={15} color={c.accent} weight="semibold" /> : null}</View>
                <Text maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} weight={a.on ? '600' : undefined} style={{ flex: 1 }}>
                  {a.label}
                </Text>
                {a.opens ? <Icon name="chevron" size={12} color={c.dim} /> : null}
              </Press>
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
 * A pop-up button, drawn like the round 1 Books sort button: a quiet panel with a hairline edge,
 * what it shows on the left, and a chevron that turns while the menu is open. `children` is what
 * the button shows. The menu hangs from the button's left edge.
 */
export function Dropdown({ groups, action, children, label, style, active }: { groups: MenuGroup[]; action?: MenuAction | null; children: ReactNode; label: string; style?: StyleProp<ViewStyle>; active?: boolean }) {
  const c = useColors();
  const actions = action ? [action] : [];
  const menu = useMenuPlace(groups, actions, false, 'left');
  const open = () => {
    haptic.select();
    menu.open();
  };
  const shown = !!menu.place;

  return (
    <View ref={menu.anchor} collapsable={false} style={style}>
      <Press accessibilityLabel={label} accessibilityHint="Opens a menu" accessibilityState={{ expanded: shown }} onPress={open} scale={0.98} style={[styles.button, { backgroundColor: c.surface, borderColor: active || shown ? c.accent : c.line }]}>
        {children}
        <Icon name={shown ? 'up' : 'down'} size={12} color={c.dim} />
      </Press>
      <MenuCard place={menu.place} groups={groups} actions={actions} onClose={menu.close} />
    </View>
  );
}

/**
 * A button that opens a short list of things to do. `children` draws the button from whether the
 * menu is open and what a tap does. While it is open the same button sits above the dimmed page,
 * so a second tap on it closes the menu, as does a tap anywhere outside.
 */
export function ActionMenu({ items, children }: { items: MenuItem[]; children: (open: boolean, onPress: () => void) => ReactNode }) {
  const menu = useMenuPlace([{ options: items }], [], false);
  const open = () => {
    haptic.select();
    menu.open();
  };
  return (
    <View ref={menu.anchor} collapsable={false}>
      {children(!!menu.place, open)}
      <MenuCard place={menu.place} groups={[]} actions={[]} items={items} onClose={menu.close} over={{ box: menu.box, node: children(true, menu.close) }} />
    </View>
  );
}

/** What the thing a long press opens a menu on needs: spread it onto its Press. */
export type HoldProps = { onLongPress: () => void; delayLongPress: number; onPressIn?: () => void; onPressOut?: () => void; accessibilityActions: { name: string; label: string }[]; onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => void };

/**
 * The held item, lifted out of the dimmed page onto a card while its menu is open, the way iOS
 * lifts something you press and hold: its card and a soft shadow fade in under it. It is never
 * scaled, since iOS scales a snapshot and the cover and text go soft. The card reaches `liftY`
 * past it above and below; less than 0 trims an item's own padding. Not touchable; tapping it
 * closes the menu.
 */
function Lifted({ box, liftY, children }: { box: Box; liftY: number; children: ReactNode }) {
  const c = useColors();
  const up = useSharedValue(0);
  useEffect(() => {
    up.value = withTiming(1, { duration: 180, reduceMotion: ReduceMotion.System });
  }, [up]);
  const card = useAnimatedStyle(() => ({ shadowOpacity: up.value * 0.45, backgroundColor: c.surface, opacity: 0.4 + up.value * 0.6 }));
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: box.x - MENU.lift, top: box.y - liftY, width: box.width + MENU.lift * 2, height: box.height + liftY * 2 }}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.lifted, card]} />
      <View style={{ position: 'absolute', left: MENU.lift, top: liftY, width: box.width, height: box.height }}>
        <StillCovers.Provider value>{children}</StillCovers.Provider>
      </View>
    </View>
  );
}

/** How far a held item dims while the finger is down, over exactly the hold time. */
export const HELD_DIM = 0.8;
const noHold: HoldProps = { onLongPress: () => {}, delayLongPress: 0, accessibilityActions: [], onAccessibilityAction: () => {} };

/**
 * A menu that opens when you press and hold something (a book on a shelf), the way iOS context
 * menus do. While the finger is down the item dims, over exactly the hold time; when the
 * menu opens, the item lifts out of the dimmed page onto its own card above it, and the menu has
 * the item's title at the top. `children` gets the props to spread onto the thing being held;
 * VoiceOver users get the same menu as a "Show actions" action. The menu card is the same one the
 * pop-up buttons open. `liftY` is how far the lifted card reaches above and below the item; an
 * item with room of its own (a list row) needs none.
 */
export function HoldMenu({ heading, sub, groups, actions, children, style, liftY = MENU.lift }: { heading: string; sub?: string; groups: MenuGroup[]; actions: MenuAction[]; children: (hold: HoldProps) => ReactNode; style?: StyleProp<ViewStyle>; liftY?: number }) {
  const menu = useMenuPlace(groups, actions, true, 'auto', liftY);
  const sink = useSharedValue(0);
  const open = () => {
    haptic.tap();
    menu.open();
  };
  const hold: HoldProps = {
    onLongPress: open,
    delayLongPress: HOLD_MS,
    // Dims over the hold, so it is darkest just as the menu opens; a short tap barely changes it.
    onPressIn: () => {
      sink.value = withTiming(1, { duration: HOLD_MS, reduceMotion: ReduceMotion.System });
    },
    onPressOut: () => {
      sink.value = withSpring(0, { mass: 0.4, stiffness: 420, damping: 24, reduceMotion: ReduceMotion.System });
    },
    accessibilityActions: [{ name: 'actions', label: 'Show actions' }],
    onAccessibilityAction: (e) => {
      if (e.nativeEvent.actionName === 'actions') open();
    },
  };
  const lifted = !!menu.place;
  const sinking = useAnimatedStyle(() => ({ opacity: 1 - sink.value * (1 - HELD_DIM) }));
  return (
    <View ref={menu.anchor} collapsable={false} style={style}>
      {/* While its menu is open the item is shown lifted above the page, so the one in the page steps
          aside, in the same render that shows the lifted one so neither flickers. */}
      <View style={{ opacity: lifted ? 0 : 1 }}>
        <Animated.View style={sinking}>{children(hold)}</Animated.View>
      </View>
      <MenuCard place={menu.place} heading={{ title: heading, sub }} groups={groups} actions={actions} onClose={menu.close} lifted={{ box: menu.box, node: children(noHold), liftY }} />
    </View>
  );
}

/** How long a press has to be held before its menu opens (iOS context menus open at about this). */
export const HOLD_MS = 400;

/** What a pop-up button shows, left-aligned: its name, quiet, over the value in use. */
export function MenuFace({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text variant="caption" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1}>
        {label}
      </Text>
      <Text variant="label" color="ink" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1}>
        {value}
      </Text>
    </View>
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
  button: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.control, borderWidth: StyleSheet.hairlineWidth },
  card: { position: 'absolute', borderRadius: radius.menu, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 24, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
  title: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xs, height: MENU.title },
  heading: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.sm, height: MENU.heading, justifyContent: 'center' },
  lifted: { borderRadius: radius.panel, shadowColor: '#000', shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 14 },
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
