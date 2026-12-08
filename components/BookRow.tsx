import { memo } from 'react';
import { View } from 'react-native';
import { longDate } from '../lib/dates';
import { duration, percentOf } from '../lib/format';
import type { Book } from '../lib/types';
import { space } from '../theme';
import { Stars } from './controls';
import { Cover } from './Cover';
import { Meter, Row } from './layout';
import { Text } from './Text';

export const seriesText = (b: Pick<Book, 'series'>) => (b.series ? `${b.series.name}${b.series.position ? ` #${b.series.position}` : ''}` : '');

export function bookStatus(b: Book) {
  if (b.shelf === 'current') return b.total_pages ? `Page ${b.current_page} of ${b.total_pages}, ${percentOf(b.current_page, b.total_pages)}%` : `Page ${b.current_page}`;
  if (b.shelf === 'read') return b.finished ? `Finished ${longDate(b.finished)}` : 'Finished';
  const length = b.total_pages ? `${b.meta?.pages_estimated ? 'About ' : ''}${b.total_pages} pages` : 'Page count not set';
  return b.meta?.rating ? `${length}, readers rate it ${b.meta.rating.toFixed(1)}` : length;
}

export const BookRow = memo(function BookRow({ book, secondsLeft, onPress }: { book: Book; secondsLeft?: number | null; onPress: (id: string) => void }) {
  const status = bookStatus(book) + (secondsLeft ? `, about ${duration(secondsLeft)} left` : '');
  const series = seriesText(book);
  return (
    <Row onPress={() => onPress(book.id)} label={`${book.title} by ${book.author}. ${series} ${status}${book.rating ? `, you rated it ${book.rating} stars` : ''}`} leading={<Cover book={book} size="m" />} style={{ alignItems: 'flex-start', paddingVertical: space.md }}>
      <Text variant="heading" numberOfLines={2}>
        {book.title}
      </Text>
      <Text variant="label" numberOfLines={1}>
        {book.author}
      </Text>
      {series ? (
        <Text variant="caption" color="accent" numberOfLines={1}>
          {series}
        </Text>
      ) : null}
      <Text variant="caption">{status}</Text>
      {book.shelf === 'current' && book.total_pages ? (
        <View style={{ marginTop: space.xs }}>
          <Meter value={book.current_page} max={book.total_pages} label={`${book.title} progress`} />
        </View>
      ) : null}
      <Stars rating={book.rating} />
    </Row>
  );
});
