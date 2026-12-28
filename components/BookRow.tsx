import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { longDate } from '../lib/dates';
import { duration, percentOf } from '../lib/format';
import type { Book } from '../lib/types';
import { space, useColors } from '../theme';
import { Stars } from './controls';
import { Cover } from './Cover';
import { Meter, Row } from './layout';
import { SeriesLink } from './SeriesLink';
import type { HoldProps } from './Menu';
import { Text } from './Text';

export const seriesText = (b: Pick<Book, 'series'>) => (b.series ? `${b.series.name}${b.series.position ? ` #${b.series.position}` : ''}` : '');

export function bookStatus(b: Book) {
  if (b.shelf === 'current') return b.total_pages ? `Page ${b.current_page} of ${b.total_pages}, ${percentOf(b.current_page, b.total_pages)}%` : `Page ${b.current_page}`;
  if (b.shelf === 'read') return b.finished ? `Finished ${longDate(b.finished)}` : 'Finished';
  const length = b.total_pages ? `${b.meta?.pages_estimated ? 'About ' : ''}${b.total_pages} pages` : 'Page count not set';
  return b.meta?.rating ? `${length}, readers rate it ${b.meta.rating.toFixed(1)}` : length;
}

/** The facts that matter on this shelf, short, in one line: what a library card would show. */
export function bookFacts(b: Book, secondsLeft?: number | null): string[] {
  const year = b.meta?.year ? String(b.meta.year) : '';
  const pages = b.total_pages ? `${b.meta?.pages_estimated ? 'about ' : ''}${b.total_pages} pages` : '';
  if (b.shelf === 'current') return [b.total_pages ? `Page ${b.current_page} of ${b.total_pages}` : `Page ${b.current_page}`, secondsLeft ? `${duration(secondsLeft)} left` : ''].filter(Boolean);
  if (b.shelf === 'read') return [b.finished ? `Read ${longDate(b.finished)}` : 'Read', pages].filter(Boolean);
  return [pages, year, b.meta?.rating ? `Readers ${b.meta.rating.toFixed(1)}` : ''].filter(Boolean);
}

/**
 * One book on a shelf, laid out like a library list: cover, title, author, then the facts in one quiet
 * line, with a hairline under each book. Progress and your own stars sit under the facts.
 */
export const BookRow = memo(function BookRow({ book, secondsLeft, onPress, beforeSeries, hold }: { book: Book; secondsLeft?: number | null; onPress: (id: string) => void; beforeSeries?: () => boolean; hold?: HoldProps }) {
  const c = useColors();
  const facts = bookFacts(book, secondsLeft);
  const series = seriesText(book);
  const pct = book.shelf === 'current' && book.total_pages ? percentOf(book.current_page, book.total_pages) : null;
  return (
    <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
      <Row onPress={() => onPress(book.id)} hold={hold} label={`${book.title} by ${book.author}. ${series} ${facts.join(', ')}${book.rating ? `, you rated it ${book.rating} stars` : ''}`} leading={<Cover book={book} size="m" />} style={{ alignItems: 'flex-start', paddingVertical: space.md }}>
        <Text variant="heading" numberOfLines={2}>
          {book.title}
        </Text>
        <Text variant="label" numberOfLines={1}>
          {book.author}
          {series ? <SeriesLink inline name={book.series!.name} text={series} before={beforeSeries} /> : null}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {facts.join('  \u00B7  ')}
        </Text>
        {pct !== null ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs }}>
            <View style={{ flex: 1 }}>
              <Meter value={book.current_page} max={book.total_pages} label={`${book.title} progress`} />
            </View>
            <Text variant="caption" color="accent">
              {pct}%
            </Text>
          </View>
        ) : null}
        {book.rating ? (
          <View style={{ marginTop: 2 }}>
            <Stars rating={book.rating} />
          </View>
        ) : null}
      </Row>
    </View>
  );
});
