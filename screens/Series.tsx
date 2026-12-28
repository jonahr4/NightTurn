// One series, opened from a series line: every book Open Library files under it, in order, each drawn
// like a Discover search result with the plus beside it. A book already on a shelf shows its check.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { FoundRow } from '../components/FoundRow';
import { Empty, Screen } from '../components/layout';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import type { Card } from '../lib/catalog';
import { shelve } from '../lib/discover';
import { plural } from '../lib/format';
import { catalog } from '../lib/library';
import { seriesBooks } from '../lib/series';
import { useLib } from '../lib/store';
import type { Book } from '../lib/types';
import { space } from '../theme';

/** A book on a shelf that Open Library did not list, drawn like a catalogue card so the row looks the same. */
const asCard = (b: Book): Card => ({
  work: b.meta?.work || `shelf:${b.id}`,
  title: b.title,
  author: b.author,
  author_keys: [],
  year: 0,
  pages: b.total_pages,
  coverId: null,
  cover: b.cover,
  rating: 0,
  ratings_count: 0,
  readers: 0,
  editions: 0,
  edition: '',
  subjects: [],
  languages: [],
  foreign: false,
  isbn: '',
  series: b.series ?? null,
  series_key: '',
});

export default function SeriesScreen() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const lib = useLib();
  const [found, setFound] = useState<Card[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    setError('');
    catalog.series(name).then(setFound, () => setError('Could not load the series. Check your connection.'));
  }, [name]);
  useEffect(load, [load]);

  // The catalogue's list, then any book on a shelf it missed, all in series order.
  const listed = new Set((found ?? []).map((c) => c.work));
  const missed = found ? seriesBooks(lib.books, name).filter((b) => !b.meta?.work || !listed.has(b.meta.work)) : [];
  const place = (c: Card) => c.series?.position ?? Number.MAX_VALUE;
  const cards = [...(found ?? []), ...missed.map(asCard)].sort((a, b) => place(a) - place(b) || a.title.localeCompare(b.title));
  const rows = shelve(cards, lib);
  const onShelf = rows.filter((c) => c.owned).length;

  return (
    <Screen gap={space.md}>
      <Stack.Screen options={{ title: '' }} />
      <View style={{ gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">
          {name}
        </Text>
        {found ? <Text variant="caption">{`${plural(rows.length, 'book')}${onShelf ? `, ${onShelf} on your shelves` : ''}`}</Text> : null}
      </View>
      {error ? <Problem message={error} onRetry={load} /> : null}
      {!found && !error ? <Loading label="Finding the books in this series" /> : null}
      {found && !rows.length ? <Empty title="No books found" body="Open Library does not list any books in this series." /> : null}
      <View>
        {rows.map((card) => (
          <FoundRow key={card.work} card={card} />
        ))}
      </View>
    </Screen>
  );
}
