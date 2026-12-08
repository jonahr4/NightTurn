// A catalogue book: enough to decide, and one tap to shelve it.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import type { Card } from '../lib/catalog';
import { ownedBook } from '../lib/discover';
import { duration } from '../lib/format';
import { haptic } from '../lib/haptics';
import { addFromCatalog } from '../lib/library';
import { useLib } from '../lib/store';
import { averagePace } from '../lib/stats';
import type { Shelf } from '../lib/types';
import { space } from '../theme';
import { Button } from './controls';
import { Cover } from './Cover';
import { Press } from './Press';
import { Text } from './Text';

const ON_SHELF: Record<Shelf, string> = { want: 'On your list', current: 'Reading now', read: 'You read it' };

export const readerRating = (c: Pick<Card, 'rating' | 'ratings_count'>) =>
  c.rating && c.ratings_count ? `Readers: ${c.rating.toFixed(1)} of 5 from ${c.ratings_count.toLocaleString('en-US')}` : 'No reader ratings yet';

export function useTimeToRead(pages: number) {
  const pace = averagePace(useLib().sessions);
  return pace && pages ? `About ${duration(pages * pace)} at your pace` : '';
}

export function AddButton({ card, shelf = 'want' }: { card: Card; shelf?: Shelf }) {
  const lib = useLib();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const mine = ownedBook(lib.books, card);
  if (mine) return <Button title={ON_SHELF[mine.shelf]} accessibilityLabel={`${card.title}: ${ON_SHELF[mine.shelf]}. Open`} onPress={() => { router.dismissAll(); router.push(`/book/${mine.id}`); }} />;
  return (
    <Button
      icon="plus"
      title={busy ? 'Adding' : 'Want to read'}
      accessibilityLabel={`Add ${card.title} to Want to Read`}
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          await addFromCatalog(card, undefined, shelf);
          haptic.tap();
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

export function FoundRow({ card, onHide }: { card: Card; onHide?: () => void }) {
  const router = useRouter();
  const time = useTimeToRead(card.pages);
  const series = card.series ? `${card.series.name}${card.series.position ? ` #${card.series.position}` : ''}` : '';
  const facts = [card.year || '', card.pages ? `${card.pages} pages` : ''].filter(Boolean).join(', ');
  return (
    <View style={{ gap: space.sm, paddingVertical: space.sm }}>
      <Press
        accessibilityLabel={`${card.title} by ${card.author}. ${series} ${facts}. ${readerRating(card)}. ${time}. More about this book`}
        onPress={() => router.push(`/found/${card.work}`)}
        scale={0.985}
        style={{ flexDirection: 'row', gap: space.md, justifyContent: 'flex-start' }}
      >
        <Cover book={{ title: card.title, cover: card.coverId ? `ol:${card.coverId}` : '' }} size="l" />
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
          <Text variant="caption">{facts}</Text>
          <Text variant="caption">{readerRating(card)}</Text>
          {time ? <Text variant="caption">{time}</Text> : null}
        </View>
      </Press>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: space.sm }}>
        {onHide ? <Button kind="text" title="Not for me" accessibilityLabel={`Not for me: hide ${card.title}`} onPress={onHide} /> : null}
        <AddButton card={card} />
      </View>
    </View>
  );
}
