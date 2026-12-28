// One series, opened from the series line on a book's page: its books from every shelf, in order.
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { BookHold } from '../components/BookActions';
import { BookRow } from '../components/BookRow';
import { Empty, Screen } from '../components/layout';
import { Text } from '../components/Text';
import { plural } from '../lib/format';
import { forecast } from '../lib/insights';
import { seriesBooks } from '../lib/series';
import { useLib } from '../lib/store';
import { SHELF_NAMES, SHELVES } from '../lib/types';
import { space } from '../theme';

export default function SeriesScreen() {
  const { name = '' } = useLocalSearchParams<{ name: string }>();
  const lib = useLib();
  const router = useRouter();
  const open = useCallback((id: string) => router.push(`/book/${id}`), [router]);
  const books = seriesBooks(lib.books, name);
  const shelves = SHELVES.map((s) => [SHELF_NAMES[s], books.filter((b) => b.shelf === s).length] as const).filter(([, n]) => n);

  return (
    <Screen gap={space.md}>
      <Stack.Screen options={{ title: '' }} />
      {books.length ? (
        <>
          <View style={{ gap: space.xs }}>
            <Text variant="title" accessibilityRole="header">
              {name}
            </Text>
            <Text variant="caption">{`${plural(books.length, 'book')} on your shelves. ${shelves.map(([shelf, n]) => `${shelf}: ${n}`).join(', ')}`}</Text>
          </View>
          <View>
            {books.map((book) => (
              <BookHold key={book.id} book={book} liftY={-space.xs}>
                {(hold) => <BookRow book={book} secondsLeft={book.shelf === 'current' ? forecast(lib, book)?.seconds : null} onPress={open} hold={hold} />}
              </BookHold>
            ))}
          </View>
        </>
      ) : (
        <Empty title="No books in this series" body="None of the books on your shelves are in it now." />
      )}
    </Screen>
  );
}
