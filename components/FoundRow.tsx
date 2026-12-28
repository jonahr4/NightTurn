// A catalogue book: enough to decide, and one tap to shelve it.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { cardCover, type Card } from '../lib/catalog';
import { dayOf } from '../lib/dates';
import { moveBook, starBook } from '../lib/db/write';
import { ownedBook } from '../lib/discover';
import { duration } from '../lib/format';
import { haptic } from '../lib/haptics';
import { addFromCatalog } from '../lib/library';
import { act, useLib } from '../lib/store';
import { averagePace } from '../lib/stats';
import type { Shelf } from '../lib/types';
import { CHROME_SCALE, space, TARGET, useColors } from '../theme';
import { Button } from './controls';
import { Cover } from './Cover';
import { Icon, type IconName } from './Icon';
import { ActionMenu, type MenuItem } from './Menu';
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

const ADDS: { shelf: Shelf; icon: IconName; long: string }[] = [
  { shelf: 'want', icon: 'plus', long: 'Want to read' },
  { shelf: 'current', icon: 'play', long: 'Start reading' },
];

/** Shelve a catalogue book, once, whichever shelf was tapped. */
function useAdd(card: Card) {
  const [busy, setBusy] = useState<Shelf | null>(null);
  const add = async (shelf: Shelf, starred = false) => {
    setBusy(shelf);
    try {
      await addFromCatalog(card, undefined, shelf, starred);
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

/** The round plus is bigger than the smallest touch target: it is the one thing to tap on the row. */
const PLUS = 56;

/** The big round button beside a cover: a plus, or a check over where the book already sits. A cross while its menu is open. */
function Plus({ open, shelf, label, disabled, onPress }: { open: boolean; shelf?: Shelf; label: string; disabled?: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={open ? 'Close the menu' : label} accessibilityHint={open ? undefined : 'Opens a menu'} accessibilityState={{ expanded: open }} disabled={disabled} onPress={onPress} style={{ alignItems: 'center', gap: 2 }}>
      <View style={{ width: PLUS, height: PLUS, borderRadius: PLUS / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: shelf ? c.raised : c.accent }}>
        <Icon name={open ? 'close' : shelf ? 'check' : 'plus'} size={24} weight="semibold" color={shelf ? c.ink : c.onAccent} />
      </View>
      {shelf ? (
        <Text variant="caption" weight="600" maxFontSizeMultiplier={CHROME_SCALE} numberOfLines={1} style={{ color: c.ink }}>
          {SHORT_SHELF[shelf]}
        </Text>
      ) : null}
    </Press>
  );
}

/**
 * Beside the cover: one plus that opens Want, Star and Read. What already applies has a checkmark.
 * The shelf the book is on opens the book, as the round button always did for a book you have;
 * another shelf moves it there. Starring a book you do not have yet puts it on Want to Read too.
 */
export function RowActions({ card }: { card: Card }) {
  const lib = useLib();
  const router = useRouter();
  const { busy, add } = useAdd(card);
  const mine = ownedBook(lib.books, card);
  const starred = !!mine?.meta?.starred;
  const change = (f: Parameters<typeof act>[0]) => {
    act(f);
    haptic.tap();
  };
  const shelfItem = (shelf: Shelf, label: string, says: string): MenuItem =>
    mine?.shelf === shelf
      ? { label, says: `${card.title}: ${ON_SHELF[shelf]}. Open`, on: true, opens: true, onPress: () => openBook(router, mine.id) }
      : { label, says, on: false, onPress: () => (mine ? change((db) => moveBook(db, mine.id, shelf, dayOf())) : add(shelf)) };
  const items: MenuItem[] = [
    // Only a book being read has this line: there is no option here that starts one.
    ...(mine?.shelf === 'current' ? [shelfItem('current', 'Reading', '')] : []),
    shelfItem('want', 'Want', mine ? `Move ${card.title} to Want to Read` : `Add ${card.title} to Want to Read`),
    { label: 'Star', says: starred ? `Remove the star from ${card.title}` : `Star ${card.title}`, on: starred, onPress: () => (mine ? change((db) => starBook(db, mine.id, !starred)) : add('want', true)) },
    shelfItem('read', 'Read', mine ? `Move ${card.title} to Read, finished today` : `Add ${card.title} to Read, finished today`),
  ];
  return (
    <ActionMenu items={items}>
      {(open, onPress) => <Plus open={open} shelf={mine?.shelf} label={mine ? `${card.title}: ${ON_SHELF[mine.shelf]}. Change` : `Add ${card.title}`} disabled={busy !== null} onPress={onPress} />}
    </ActionMenu>
  );
}

const SHORT_SHELF: Record<Shelf, string> = { want: 'On list', current: 'Reading', read: 'Read' };

export function FoundRow({ card, onHide }: { card: Card; onHide?: () => void }) {
  const router = useRouter();
  const c = useColors();
  const starred = !!ownedBook(useLib().books, card)?.meta?.starred;
  const time = useTimeToRead(card.pages);
  const series = card.series ? `${card.series.name}${card.series.position ? ` #${card.series.position}` : ''}` : '';
  // Found by ISBN: the printing's year sits in its own line, so the work's first year would only confuse.
  const facts = [card.exact ? '' : card.year || '', card.pages ? `${card.pages} pages` : ''].filter(Boolean).join(', ');
  const edition = card.exact ? `This edition: ${[card.exact.publisher, card.exact.year, card.exact.format.toLowerCase()].filter(Boolean).join(', ') || card.exact.isbn}` : '';
  // One unit: cover, the words centred on it, and the plus at the right edge.
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm }}>
      <Press
        accessibilityLabel={`${card.title} by ${card.author}. ${starred ? 'Starred. ' : ''}${series} ${facts}. ${edition ? `${edition}. ` : ''}${readerRating(card)}. ${time}. More about this book`}
        onPress={() => router.push(`/found/${card.work}`)}
        scale={0.985}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md }}
      >
        <Cover book={cardCover(card)} size="l" />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', gap: space.xs }}>
            <Text variant="heading" numberOfLines={3} style={{ flexShrink: 1 }}>
              {card.title}
            </Text>
            {starred ? (
              <View style={{ paddingTop: 4 }}>
                <Icon name="star" size={14} color={c.accent} />
              </View>
            ) : null}
          </View>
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
