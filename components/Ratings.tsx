// What readers think of a book: each source's rating, named, Open Library's spread of stars,
// and where to read the reviews themselves (Goodreads has the most, and no longer lets apps read them).
import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';
import { goodreadsUrl, type SourceRating } from '../lib/google';
import { space, useColors } from '../theme';
import { Row } from './layout';
import { Text } from './Text';

const count = (n: number) => n.toLocaleString('en-US');

/** The one-line summary for lists: the most-rated source, named. */
export function ratingLine(r: SourceRating | undefined) {
  return r ? `${r.average.toFixed(1)} of 5 from ${count(r.count)} on ${r.source}` : 'No reader ratings yet';
}

function Stars({ counts }: { counts: number[] }) {
  const c = useColors();
  const most = Math.max(...counts);
  const total = counts.reduce((a, b) => a + b, 0);
  return (
    <View style={{ gap: 3 }} accessible accessibilityLabel={`Open Library stars: ${[5, 4, 3, 2, 1].map((n) => `${n} stars ${counts[n - 1]}`).join(', ')}`}>
      {[5, 4, 3, 2, 1].map((n) => {
        const v = counts[n - 1];
        return (
          <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Text variant="caption" style={{ width: 14, textAlign: 'right' }}>
              {n}
            </Text>
            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.raised, overflow: 'hidden' }}>
              <View style={{ width: `${most ? (v / most) * 100 : 0}%`, height: 6, borderRadius: 3, backgroundColor: c.accent }} />
            </View>
            <Text variant="caption" style={{ width: 40, textAlign: 'right' }}>
              {total ? `${Math.round((v / total) * 100)}%` : ''}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export function Ratings({ book, ratings = [], stars }: { book: { isbn?: string; title: string; author?: string }; ratings?: SourceRating[]; stars?: number[] | null }) {
  return (
    <View style={{ gap: space.md }}>
      {ratings.length ? (
        ratings.map((r) => (
          <Text key={r.source} variant="label" color="ink">
            {r.average.toFixed(1)} of 5 <Text variant="caption">from {count(r.count)} {r.count === 1 ? 'rating' : 'ratings'} on {r.source}</Text>
          </Text>
        ))
      ) : (
        <Text color="dim">No reader ratings on Open Library or Google Books yet.</Text>
      )}
      {stars ? <Stars counts={stars} /> : null}
      <View>
        <Row onPress={() => openBrowserAsync(goodreadsUrl(book))} label="Read reviews on Goodreads, opens in the browser" chevron>
          <Text>Read reviews on Goodreads</Text>
          <Text variant="caption">{book.isbn ? 'Opens this edition' : 'Opens a search for this book'}</Text>
        </Row>
        {ratings.map((r) => (
          <Row key={r.source} onPress={() => openBrowserAsync(r.url)} label={`${r.source}, opens in the browser`} chevron>
            <Text>{r.source}</Text>
          </Row>
        ))}
      </View>
    </View>
  );
}
