// Badges in a grid or a row: each one a beige page (BadgePage) with its name and either the night it
// was earned or how far along it is. Tapping one opens its detail, earned or not.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { badgeLabel, type Tile } from '../lib/badges';
import { shortDate } from '../lib/dates';
import { useLib } from '../lib/store';
import type { Earned } from '../lib/trends';
import { space } from '../theme';
import { BadgePage, usePagePress } from './BadgePage';
import { Button } from './controls';
import { Press } from './Press';
import { Text } from './Text';

const FIRST = 6;

/** What one cell needs, from an earned badge or a board tile. */
export type Cell = { id: string; kind: Earned['kind']; value: number; label: string; earned: boolean; pct: number; caption: string; bookId: string | null; a11y: string };

export const cellOfEarned = (b: Earned): Cell => ({
  id: b.id,
  kind: b.kind,
  value: b.value,
  label: badgeLabel(b),
  earned: true,
  pct: 100,
  caption: shortDate(b.date),
  bookId: b.kind === 'finished' ? b.book_id : null,
  a11y: `${b.text}, earned ${shortDate(b.date)}`,
});

export const cellOfTile = (t: Tile): Cell => ({
  id: t.id,
  kind: t.kind,
  value: t.value,
  label: t.label,
  earned: !!t.earned,
  pct: t.progress.pct,
  caption: t.earned ? shortDate(t.earned.date) : t.progress.pct >= 1 ? `${Math.floor(t.progress.pct)}% there` : t.progress.pct > 0 ? 'Just begun' : 'Not started',
  bookId: t.kind === 'finished' ? t.bookId : null,
  a11y: t.earned ? `${t.name}, earned ${shortDate(t.earned.date)}` : `${t.name}, not earned yet. ${t.progress.of}`,
});

export function BadgeCell({ cell, size = 84, delay = 0, width }: { cell: Cell; size?: number; delay?: number; width?: number | `${number}%` }) {
  const router = useRouter();
  const book = useLib().books.find((b) => b.id === cell.bookId);
  const tilt = usePagePress();
  return (
    <View style={{ width, alignItems: 'center', justifyContent: 'flex-start' }}>
      <Press
        accessibilityLabel={`${cell.a11y}. Opens the badge`}
        onPress={() => router.push(`/badge/${encodeURIComponent(cell.id)}`)}
        onPressIn={tilt.onPressIn}
        onPressOut={tilt.onPressOut}
        scale={0.95}
        style={{ alignItems: 'center', justifyContent: 'flex-start', gap: space.xs, paddingHorizontal: space.xs, minHeight: 0 }}
      >
        <Animated.View style={tilt.style}>
          <BadgePage kind={cell.kind} value={cell.value} pct={cell.pct} earned={cell.earned} book={book} size={size} delay={delay} />
        </Animated.View>
        <Text variant="label" color={cell.earned ? 'ink' : 'dim'} center numberOfLines={2} style={{ marginTop: space.xs, maxWidth: size + 24 }}>
          {cell.label}
        </Text>
        {cell.caption ? (
          <Text variant="caption" center color={cell.earned ? 'dim' : 'accent'} numberOfLines={1}>
            {cell.caption}
          </Text>
        ) : null}
      </Press>
    </View>
  );
}

/** A wrapping grid, three across. Shows the first six with a button for the rest when `fold` is set. */
export function BadgeGrid({ cells, fold = false }: { cells: Cell[]; fold?: boolean }) {
  const [all, setAll] = useState(false);
  const shown = fold && !all ? cells.slice(0, FIRST) : cells;
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', rowGap: space.lg }}>
        {shown.map((cell, i) => (
          <BadgeCell key={cell.id} cell={cell} width="33.33%" delay={Math.min(i, 9) * 45} />
        ))}
      </View>
      {fold && cells.length > FIRST ? <Button kind="text" title={all ? 'Fewer' : `All ${cells.length}`} onPress={() => setAll(!all)} /> : null}
    </View>
  );
}

/** One row that scrolls sideways, for a book's badges and the closest ones. */
export function BadgeRow({ cells, size = 76 }: { cells: Cell[]; size?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingTop: space.xs, alignItems: 'flex-start' }}>
      {cells.map((cell, i) => (
        <BadgeCell key={cell.id} cell={cell} size={size} delay={i * 60} width={size + 28} />
      ))}
    </ScrollView>
  );
}

/** The badges already earned, newest first, as on the Books view. */
export function Badges({ list }: { list: Earned[] }) {
  return <BadgeGrid cells={list.map(cellOfEarned)} fold />;
}
