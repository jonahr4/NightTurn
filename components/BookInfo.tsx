// The parts every book page shares, whether the book is on a shelf (screens/Book) or was found in
// Discover (screens/Found): the header with its links, the author's books, and what the book is about.
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { BookInfo } from '../lib/bookInfo';
import { plural } from '../lib/format';
import { space } from '../theme';
import { seriesText } from './BookRow';
import { Button } from './controls';
import { Cover, type CoverBook } from './Cover';
import { Section } from './layout';
import { TagLinks } from './Menu';
import { Press } from './Press';
import { SeriesLink } from './SeriesLink';
import { Text } from './Text';

/** `before` runs ahead of a link that leaves the page: a sheet closes itself there, so the next page is not under it. */
type Links = { info: BookInfo; before?: () => void };

/** The first author's name, and what opens their books in Discover. No `open` without their Open Library key. */
function useAuthor({ info, before }: Links) {
  const router = useRouter();
  const name = info.author.split(',')[0];
  const open = () => {
    before?.();
    router.push({ pathname: '/discover', params: { author: info.authorKey, name } });
  };
  return { name, open: info.authorKey ? open : undefined };
}

/** Cover, title, author, series and readers' rating. `children` (pages, progress) go between the series and the rating. */
export function BookHead({ info, before, cover, children }: Links & { cover: CoverBook; children?: ReactNode }) {
  const author = useAuthor({ info, before });
  return (
    <View style={{ flexDirection: 'row', gap: space.lg }}>
      <Cover book={cover} size="xl" />
      <View style={{ flex: 1, gap: space.xs }}>
        <Text variant="title" accessibilityRole="header">
          {info.title}
        </Text>
        {author.open ? (
          <Press
            accessibilityRole="link"
            accessibilityLabel={`More books by ${author.name}`}
            onPress={author.open}
            hitSlop={{ top: 12, bottom: 4, left: 8, right: 8 }}
            style={{ minHeight: 0, minWidth: 0, alignSelf: 'flex-start' }}
          >
            {/* The same colour as a plain name; the tap is the only difference. */}
            <Text variant="label">{info.author}</Text>
          </Press>
        ) : info.author ? (
          <Text variant="label">{info.author}</Text>
        ) : null}
        {info.series ? <SeriesLink name={info.series.name} text={seriesText({ series: info.series })} before={before} /> : null}
        {children}
        {info.rating ? (
          <Text variant="caption">
            Readers rate it {info.rating.average.toFixed(1)}
            {info.rating.count ? ` (${plural(info.rating.count, 'rating')} on ${info.rating.source})` : ''}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** The wide button to the same place as the author's name. */
export function MoreByAuthor(links: Links) {
  const author = useAuthor(links);
  return author.open ? <Button icon="search" title={`Find more by ${author.name}`} onPress={author.open} /> : null;
}

/** The description, the printing's facts and the subjects. `missing` stands in for a description; without it a book with nothing to say has no section. */
export function AboutBook({ info, before, missing }: Links & { missing?: string }) {
  const router = useRouter();
  const [more, setMore] = useState(false);
  if (!info.description && !info.subjects.length && !missing) return null;
  const facts = [info.year ? `First published ${info.year}` : '', info.publisher, info.isbn ? `ISBN ${info.isbn}` : ''].filter(Boolean).join(', ');
  const openSubject = (subject: string) => {
    before?.();
    router.push({ pathname: '/discover', params: { subject } });
  };
  return (
    <Section title="About">
      {info.description ? (
        <>
          <Text numberOfLines={more ? undefined : 6}>{info.description}</Text>
          {info.description.length > 260 ? <Button kind="text" title={more ? 'Show less' : 'Read more'} onPress={() => setMore(!more)} style={{ alignSelf: 'flex-start' }} /> : null}
        </>
      ) : missing ? (
        <Text color="dim">{missing}</Text>
      ) : null}
      {facts ? <Text variant="caption">{facts}</Text> : null}
      {info.subjects.length ? <TagLinks label="Subjects" tags={info.subjects.slice(0, 8)} onPress={openSubject} /> : null}
    </Section>
  );
}
