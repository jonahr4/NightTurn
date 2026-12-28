// Swipe a book left on the Books list for Edit and Delete, the way Mail does it. A tap still opens
// the book and a hold still opens its menu: the row only moves once a finger has gone 10pt sideways,
// which is also where the press underneath gives up.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Swipeable, { SwipeDirection, type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import type { Book } from '../lib/types';
import { CHROME_SCALE, space, useColors } from '../theme';
import { confirmRemove, useTimed } from './BookActions';
import { Icon, type IconName } from './Icon';
import type { HoldProps } from './Menu';
import { Press } from './Press';
import { Text } from './Text';

/** The list's one open row. Opening another, scrolling or leaving the page closes it. */
export type SwipeRows = {
  opened: (row: SwipeableMethods) => void;
  closed: (row: SwipeableMethods) => void;
  /** Close the open row, unless it is `except`. True when there was one to close. */
  close: (except?: SwipeableMethods | null) => boolean;
};

export function swipeRows(): SwipeRows {
  let open: SwipeableMethods | null = null;
  const close = (except?: SwipeableMethods | null) => {
    if (!open || open === except) return false;
    const row = open;
    open = null;
    row.close();
    return true;
  };
  return {
    opened: (row) => {
      close(row);
      open = row;
    },
    closed: (row) => {
      if (open === row) open = null;
    },
    close,
  };
}

export const useSwipeRows = () => useMemo(swipeRows, []);

const ACTION = 76;
/** How long after a swipe ends the press underneath may still report a tap for the same touch. */
const LIFT_MS = 100;

/**
 * Keeps a tap and a hold on the row apart from a swipe. `taps` is asked before a tap does anything:
 * false at the end of a swipe, and when a row was open, which the tap closes instead, as in Mail.
 */
export type SwipeGuard = { taps: () => boolean; hold: (hold: HoldProps) => HoldProps };

/**
 * `bleed` is how far the row reaches into the page's side margins, so the buttons come in from the
 * screen's edge.
 */
export function SwipeRow({ book, rows, bleed, onEdit, children }: { book: Book; rows: SwipeRows; bleed: number; onEdit: (id: string) => void; children: (guard: SwipeGuard) => ReactNode }) {
  const c = useColors();
  const timed = useTimed(book);
  const row = useRef<SwipeableMethods>(null);
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);

  // The list reuses its rows, so one that was open must not stay open for the next book drawn in it.
  // reset() puts it back at once; close() also turns off the tap that closes an open row.
  const drawn = useRef(book.id);
  useEffect(() => {
    if (drawn.current === book.id) return;
    drawn.current = book.id;
    row.current?.reset();
    row.current?.close();
  }, [book.id]);
  // Gone while open (the grid switch, a filter): nothing is open any more, so the next tap must count.
  const mine = useRef<SwipeableMethods | null>(null);
  useEffect(
    () => () => {
      if (mine.current) rows.closed(mine.current);
    },
    [rows],
  );

  // Set once a touch moves the row or closes it, until just after: lifting the finger is then not a tap.
  const swiped = useRef(false);
  const lifted = useRef<ReturnType<typeof setTimeout>>(undefined);
  const moving = () => {
    clearTimeout(lifted.current);
    swiped.current = true;
  };
  const settling = () => {
    moving();
    lifted.current = setTimeout(() => {
      swiped.current = false;
    }, LIFT_MS);
  };
  const guard: SwipeGuard = {
    taps: () => !swiped.current && !rows.close(),
    hold: (hold) => ({
      ...hold,
      // The finger that opened the menu is still down; it must not drag the row as well.
      onLongPress: () => {
        setHeld(true);
        rows.close();
        hold.onLongPress();
      },
      onPressIn: () => {
        setHeld(false);
        hold.onPressIn?.();
      },
      onPressOut: () => {
        setHeld(false);
        hold.onPressOut?.();
      },
    }),
  };
  const act = (run: () => void) => () => {
    row.current?.close();
    run();
  };

  return (
    <Swipeable
      ref={row}
      enabled={!held}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => {
        moving();
        rows.close(row.current);
      }}
      onSwipeableCloseStartDrag={moving}
      onSwipeableWillOpen={(direction) => {
        settling();
        if (direction !== SwipeDirection.LEFT || !row.current) return;
        setOpen(true);
        mine.current = row.current;
        rows.opened(row.current);
      }}
      onSwipeableWillClose={() => {
        settling();
        setOpen(false);
        if (row.current) rows.closed(row.current);
      }}
      containerStyle={{ marginHorizontal: -bleed }}
      childrenContainerStyle={{ paddingHorizontal: bleed, backgroundColor: c.bg }}
      renderRightActions={() => (
        // Out of reach of VoiceOver until swiped open; there the hold menu has the same two actions.
        <View style={styles.actions} aria-hidden={!open} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
          <Action icon="pencil" title="Edit" label={`Edit ${book.title}`} fill={c.raised} ink={c.ink} onPress={act(() => onEdit(book.id))} />
          {/* As in the hold menu, a book the timer is running on can't be removed. */}
          {timed ? null : <Action icon="trash" title="Delete" label={`Delete ${book.title}`} fill={c.bad} ink={c.onAccent} onPress={act(() => confirmRemove(book))} />}
        </View>
      )}
    >
      {children(guard)}
    </Swipeable>
  );
}

function Action({ icon, title, label, fill, ink, onPress }: { icon: IconName; title: string; label: string; fill: string; ink: string; onPress: () => void }) {
  return (
    <Press accessibilityLabel={label} onPress={onPress} scale={1} style={[styles.action, { backgroundColor: fill }]}>
      <Icon name={icon} size={20} color={ink} />
      <Text variant="label" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} style={{ color: ink }}>
        {title}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row' },
  action: { width: ACTION, alignItems: 'center', gap: space.xs },
});
