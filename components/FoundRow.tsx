// A catalogue book: enough to decide, and one tap to shelve it.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { shownCover, type Card } from '../lib/catalog';
import { ownedBook } from '../lib/discover';
import { duration } from '../lib/format';
import { haptic } from '../lib/haptics';
import { addFromCatalog } from '../lib/library';
import { useLib } from '../lib/store';
import { averagePace } from '../lib/stats';
import type { Shelf } from '../lib/types';
import { CHROME_SCALE, space, TARGET, useColors } from '../theme';
import { Button } from './controls';
import { Cover } from './Cover';
import { Icon, type IconName } from './Icon';
import { Press } from './Press';
import { ratingLine } from './Ratings';
import { Text } from './Text';

const ON_SHELF: Record<Shelf, string> = { want: 'On your list', current: 'Reading now', read: 'You read it' };

/** The most-rated source's readers, named. Search results only carry Open Library's. */
export const readerRating = (c: Pick<Card, 'rating' | 'ratings_count' | 'ratings'>) => {
  const top = c.ratings?.[0] ?? (c.rating && c.ratings_count ? { source: 'Open Library' as const, average: c.rating, count: c.ratings_count, url: '' } : undefined);
  return top ? `Readers: ${ratingLine(top)}` : 'No reader ratings yet';
};

export function useTimeToRead(pages: number) {
  const pace = averagePace(useLib().sessions);
  return pace && pages ? `About ${duration(pages * pace)} at your pace` : '';
}

const ADDS: { shelf: Shelf; icon: IconName; short: string; long: string }[] = [
  { shelf: 'want', icon: 'plus', short: 'Want', long: 'Want to read' },
  { shelf: 'current', icon: 'play', short: 'Start', long: 'Start reading' },
];

/** Shelve a catalogue book, once, whichever shelf was tapped. */
function useAdd(card: Card) {
  const [busy, setBusy] = useState<Shelf | null>(null);
  const add = async (shelf: Shelf) => {
    setBusy(shelf);
    try {
      await addFromCatalog(card, undefined, shelf);
      haptic.tap();
    } finally {
      setBusy(null);
    }
  };
  return { busy, add };
}

function openBook(router: ReturnType<typeof useRouter>, id: string) {
  router.dismissAll();
  router.push(`/book/${id}`);
}

/** Wide buttons for a footer: Want to read, or Start reading (the book goes on Reading now). */
export function AddButton({ card }: { card: Card }) {
  const lib = useLib();
  const router = useRouter();
  const { busy, add } = useAdd(card);
  const mine = ownedBook(lib.books, card);
  if (mine) return <Button title={ON_SHELF[mine.shelf]} accessibilityLabel={`${card.title}: ${ON_SHELF[mine.shelf]}. Open`} onPress={() => openBook(router, mine.id)} />;
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      {ADDS.map((a) => (
        <Button
          key={a.shelf}
          kind={a.shelf === 'current' ? 'primary' : 'secondary'}
          icon={a.icon}
          title={busy === a.shelf ? 'Adding' : a.long}
          accessibilityLabel={a.shelf === 'want' ? `Add ${card.title} to Want to Read` : `Start reading ${card.title}: add it to Reading now`}
          disabled={busy !== null}
          onPress={() => add(a.shelf)}
          style={{ flex: 1 }}
        />
      ))}
    </View>
  );
}

/** A round button with a one-word caption under it, for the narrow column beside a cover. */
function Round({ icon, caption, label, strong, disabled, onPress }: { icon: IconName; caption: string; label: string; strong?: boolean; disabled?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={label} disabled={disabled} onPress={onPress} style={{ alignItems: 'center', gap: 2 }}>
      <View style={{ width: TARGET, height: TARGET, borderRadius: TARGET / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: strong ? c.accent : c.raised }}>
        <Icon name={icon} size={18} weight="semibold" color={strong ? c.onAccent : c.ink} />
      </View>
      <Text variant="caption" weight="600" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} style={{ color: strong ? c.accent : c.ink }}>
        {caption}
      </Text>
    </Press>
  );
}

/** Beside the cover: Want and Start, or where the book already sits. */
function RowActions({ card }: { card: Card }) {
  const lib = useLib();
  const router = useRouter();
  const { busy, add } = useAdd(card);
  const mine = ownedBook(lib.books, card);
  if (mine) {
    return <Round icon="check" caption={SHORT_SHELF[mine.shelf]} label={`${card.title}: ${ON_SHELF[mine.shelf]}. Open`} onPress={() => openBook(router, mine.id)} />;
  }
  return (
    <>
      {ADDS.map((a) => (
        <Round
          key={a.shelf}
          icon={a.icon}
          caption={busy === a.shelf ? 'Adding' : a.short}
          label={a.shelf === 'want' ? `Add ${card.title} to Want to Read` : `Start reading ${card.title}: add it to Reading now`}
          strong={a.shelf === 'current'}
          disabled={busy !== null}
          onPress={() => add(a.shelf)}
        />
      ))}
    </>
  );
}

const SHORT_SHELF: Record<Shelf, string> = { want: 'On list', current: 'Reading', read: 'Read' };

export function FoundRow({ card, onHide }: { card: Card; onHide?: () => void }) {
  const router = useRouter();
  const time = useTimeToRead(card.pages);
  const series = card.series ? `${card.series.name}${card.series.position ? ` #${card.series.position}` : ''}` : '';
  // Found by ISBN: the printing's year sits in its own line, so the work's first year would only confuse.
  const facts = [card.exact ? '' : card.year || '', card.pages ? `${card.pages} pages` : ''].filter(Boolean).join(', ');
  const edition = card.exact ? `This edition: ${[card.exact.publisher, card.exact.year, card.exact.format.toLowerCase()].filter(Boolean).join(', ') || card.exact.isbn}` : '';
  // One unit: cover, the words centred on it, and the shelf buttons at the right edge.
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}>
      <Press
        accessibilityLabel={`${card.title} by ${card.author}. ${series} ${facts}. ${edition ? `${edition}. ` : ''}${readerRating(card)}. ${time}. More about this book`}
        onPress={() => router.push(`/found/${card.work}`)}
        scale={0.985}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}
      >
        <Cover book={{ title: card.title, ...shownCover(card) }} size="l" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading" numberOfLines={3}>
            {card.title}
          </Text>
          <Text variant="label" numberOfLines={1}>
            {card.author}
          </Text>
          {series ? (
            <Text variant="caption" color="accent" numberOfLines={1}>
              {series}
            </Text>
          ) : null}
          {facts ? <Text variant="caption">{facts}</Text> : null}
          {edition ? (
            <Text variant="caption" numberOfLines={2}>
              {edition}
            </Text>
          ) : null}
          <Text variant="caption">{readerRating(card)}</Text>
          {time ? <Text variant="caption">{time}</Text> : null}
        </View>
      </Press>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <RowActions card={card} />
        {onHide ? <Button kind="text" title="Hide" accessibilityLabel={`Not for me: hide ${card.title}`} onPress={onHide} /> : null}
      </View>
    </View>
  );
}
