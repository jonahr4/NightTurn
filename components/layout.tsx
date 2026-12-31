import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewProps, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardHeight } from '../hooks/useKeyboardHeight';
import { radius, space, TARGET, useColors } from '../theme';
import { IconButton } from './controls';
import { Icon } from './Icon';
import type { HoldProps } from './Menu';
import { Press } from './Press';
import { Text } from './Text';

/** The widest the page's column gets; on an iPad it sits centred with the page around it. */
export const COLUMN = 640;

/**
 * Side padding that keeps a list's rows in the same centred column as every other screen. Lists
 * (FlashList) ignore maxWidth on their content, so the column is made from padding instead.
 */
export function useSidePad() {
  const { width } = useWindowDimensions();
  return Math.max(space.side, (width - COLUMN) / 2 + space.side);
}

/** A scrolling screen under a native header or at the top of a tab. */
export function Screen({ children, safeTop, gap = space.xl, ...rest }: ScrollViewProps & { safeTop?: boolean; gap?: number }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      {...rest}
      contentContainerStyle={[{ paddingHorizontal: space.side, paddingTop: safeTop ? insets.top + space.md : space.md, paddingBottom: insets.bottom + space.xxxl, gap }, styles.column, rest.contentContainerStyle]}
    >
      {children}
    </ScrollView>
  );
}

/**
 * A sheet: title, close button, scrolling body, optional footer. `hero` is for the moments after a
 * session (Logged, You finished it): the title sits lower and centred, over centred figures.
 * `center` centres an ordinary title. `leading` is a control opposite the close button; with
 * `closable` off it is the only way out, for a form that has its own Cancel. `fill` lets the content
 * stretch to the foot of the sheet. With neither a close button nor a `leading` control the row they sit
 * in is left out, for a page whose header has them. The footer stays above the keyboard.
 */
export function Sheet({ title, subtitle, children, footer, closeLabel = 'Close', hero, center, leading, closable = true, fill, onTitle }: { title?: string; subtitle?: ReactNode; children?: ReactNode; footer?: ReactNode; closeLabel?: string; hero?: boolean; center?: boolean; leading?: ReactNode; closable?: boolean; fill?: boolean; onTitle?: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const keyboard = useKeyboardHeight();
  return (
    <View style={{ flex: 1, backgroundColor: c.surface, paddingBottom: keyboard }}>
      {hero ? (
        <View style={[styles.column, { paddingHorizontal: space.side, paddingTop: space.lg, alignItems: 'flex-end' }]}>
          <IconButton icon="close" label={closeLabel} filled onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      ) : (
        // The close button has the top row to itself; the title starts below it, so a long title
        // never runs up beside the button.
        <View style={[styles.sheetHead, styles.column]}>
          {leading || closable ? (
            <View style={{ flexDirection: 'row', justifyContent: leading ? 'space-between' : 'flex-end', minHeight: TARGET }}>
              {leading}
              {closable ? <IconButton icon="close" label={closeLabel} filled onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
            </View>
          ) : null}
          {/* No title: the page's own first lines carry it (a book found in Discover). */}
          {title ? (
            <View style={{ gap: center ? space.xs : 2 }}>
              {onTitle ? (
                // The title opens what it names (a session's book); it looks the same as any other title.
                <Press accessibilityRole="link" accessibilityLabel={`${title}. Open the book`} onPress={onTitle} hitSlop={{ top: 6, bottom: 6, left: 4, right: 8 }} style={{ minHeight: 0, minWidth: 0, alignSelf: center ? 'center' : 'flex-start' }}>
                  <Text variant="title" accessibilityRole="header" center={center}>
                    {title}
                  </Text>
                </Press>
              ) : (
                <Text variant="title" accessibilityRole="header" center={center}>
                  {title}
                </Text>
              )}
              {subtitle ? (
                <Text variant="caption" center={center}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
      <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={[{ paddingHorizontal: space.side, paddingBottom: footer ? space.lg : insets.bottom + space.xl, gap: space.lg }, fill && { flexGrow: 1 }, styles.column]}>
        {hero ? (
          // Lower and centred, and it scrolls away with the page so the figures and lines get the room.
          <View style={{ alignItems: 'center', gap: space.xs, paddingTop: space.xs }}>
            <Text variant="display" accessibilityRole="header" center>
              {title}
            </Text>
            {subtitle ? (
              <Text variant="label" color="dim" center>
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
        {children}
      </ScrollView>
      {footer ? <View style={[{ paddingHorizontal: space.side, paddingTop: space.md, paddingBottom: keyboard ? space.md : Math.max(insets.bottom, space.md), gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }, styles.column]}>{footer}</View> : null}
    </View>
  );
}

/** A section: separated by space and a hairline, headed by a sentence saying what it shows. */
export function Section({ title, note, action, children, first }: { title?: string; note?: string; action?: ReactNode; children?: ReactNode; first?: boolean }) {
  const c = useColors();
  return (
    <View style={[{ gap: space.md }, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line, paddingTop: space.xl }]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" accessibilityRole="header">
              {title}
            </Text>
            {note ? <Text variant="caption">{note}</Text> : null}
          </View>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Numbers side by side, each with the word that explains it. */
export function Figures({ items, maxScale, center }: { items: { label: string; value: string; unit?: string; tone?: 'good' | 'bad' | 'accent' }[]; maxScale?: number; center?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
      {items.map((i) => (
        <View key={i.label} style={{ flex: 1, minWidth: 92, alignItems: center ? 'center' : undefined }} accessible accessibilityLabel={`${i.label}: ${i.value} ${i.unit ?? ''}`}>
          <Text variant="figure" color={i.tone ?? 'ink'} numberOfLines={1} adjustsFontSizeToFit center={center}>
            {i.value}
            {i.unit ? <Text variant="caption"> {i.unit}</Text> : null}
          </Text>
          <Text variant="caption" maxFontSizeMultiplier={maxScale} center={center}>
            {i.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function Row({ children, onPress, label, leading, trailing, chevron, style, hold }: { children: ReactNode; onPress?: () => void; label?: string; leading?: ReactNode; trailing?: ReactNode; chevron?: boolean; style?: ViewProps['style']; hold?: HoldProps }) {
  const c = useColors();
  const body = (
    <>
      {leading}
      <View style={{ flex: 1, gap: 2 }}>{children}</View>
      {trailing}
      {chevron ? <Icon name="chevron" size={13} color={c.dim} /> : null}
    </>
  );
  const base = [styles.row, style];
  return onPress ? (
    <Press onPress={onPress} accessibilityLabel={label} accessibilityHint={hold ? 'Hold for more actions' : undefined} {...hold} scale={hold ? 1 : 0.985} style={[styles.row, style as object]}>
      {body}
    </Press>
  ) : (
    <View style={base}>{body}</View>
  );
}

export function Empty({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
      <Icon name="asterisk" size={28} color={c.accent} />
      <Text variant="title" center>
        {title}
      </Text>
      {body ? (
        <Text color="dim" center style={{ maxWidth: 320 }}>
          {body}
        </Text>
      ) : null}
      {children}
    </View>
  );
}

export function Meter({ value, max, label, track }: { value: number; max: number; label: string; track?: string }) {
  const c = useColors();
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} style={{ height: 6, borderRadius: 3, backgroundColor: track ?? c.raised, overflow: 'hidden' }}>
      <View style={{ width: `${pct}%`, height: 6, backgroundColor: c.accent }} />
    </View>
  );
}

export function Panel({ children, style }: ViewProps) {
  const c = useColors();
  return <View style={[{ backgroundColor: c.surface, borderRadius: radius.panel, padding: space.lg, gap: space.md }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  sheetHead: { gap: space.xs, paddingHorizontal: space.side, paddingTop: space.lg, paddingBottom: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm },
});
