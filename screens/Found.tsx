import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { TagLinks } from '../components/OptionList';
import { Cover } from '../components/Cover';
import { Editions } from '../components/Editions';
import { AddButton, readerRating, useTimeToRead } from '../components/FoundRow';
import { Section, Sheet } from '../components/layout';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useAsync } from '../hooks/useAsync';
import { cards } from '../lib/cards';
import type { Card, Edition } from '../lib/catalog';
import { ownedBook } from '../lib/discover';
import { addFromCatalog, catalog } from '../lib/library';
import { useLib } from '../lib/store';
import { space } from '../theme';

export default function Found() {
  const { work } = useLocalSearchParams<{ work: string }>();
  const full = useAsync(() => catalog.detail(work), work);
  const seen = cards.get(work);
  // A card found by ISBN keeps that printing's cover and details over the work's usual ones.
  const exact = seen?.exact ? { coverId: seen.coverId, edition: seen.edition, isbn: seen.isbn, publisher: seen.publisher } : {};
  const card: Card | null = seen
    ? { ...seen, ...(full.data ?? {}), ...exact, series: seen.series || full.data?.series || null, pages: seen.pages || full.data?.pages || 0 }
    : full.data;
  if (!card) {
    return (
      <Sheet title="Looking it up">
        {full.error ? <Problem message={full.error} onRetry={full.reload} /> : <Loading label="Asking Open Library" rows={1} />}
      </Sheet>
    );
  }
  return <Detail card={card} loading={full.loading} failed={!!full.error} />;
}

function Detail({ card, loading, failed }: { card: Card; loading: boolean; failed: boolean }) {
  const lib = useLib();
  const router = useRouter();
  const [picked, setPicked] = useState<Edition | null>(null);
  // Found by ISBN, that printing is the one shown and added until another is picked.
  const shown = picked ?? card.exact ?? null;
  const [showEditions, setShowEditions] = useState(false);
  const [busy, setBusy] = useState(false);
  const editions = useAsync(showEditions ? () => catalog.editions(card.work) : null, showEditions ? card.work : '');
  const pages = shown?.pages || card.pages;
  const time = useTimeToRead(pages);
  const owned = ownedBook(lib.books, card);
  const author = card.author.split(',')[0];

  const addPicked = async () => {
    setBusy(true);
    await addFromCatalog(card, picked!).catch(() => {});
    setBusy(false);
  };

  return (
    <Sheet title={card.title} subtitle={card.author} footer={picked && picked.key !== card.exact?.key && !owned ? <Button kind="primary" title={busy ? 'Adding' : 'Add this edition to Want to Read'} disabled={busy} onPress={addPicked} /> : <AddButton card={card} />}>
      <View style={{ flexDirection: 'row', gap: space.lg }}>
        <Cover book={{ title: card.title, cover: shown?.coverId ? `ol:${shown.coverId}` : card.coverId ? `ol:${card.coverId}` : '' }} size="xl" />
        <View style={{ flex: 1, gap: space.sm }}>
          {card.series ? (
            <Text variant="label" color="accent">
              {card.series.name}
              {card.series.position ? ` #${card.series.position}` : ''}
            </Text>
          ) : null}
          <Text variant="caption">{readerRating(card)}</Text>
          {card.year ? <Text variant="caption">First published {card.year}</Text> : null}
          {pages ? <Text variant="caption">{shown?.pages ? `${pages} pages in this edition` : `About ${pages} pages`}</Text> : null}
          {time ? <Text variant="label">{time}</Text> : null}
        </View>
      </View>
      {card.description ? <Text>{card.description}</Text> : <Text color="dim">{loading ? 'Fetching the description.' : failed ? 'Description unavailable right now.' : 'The catalogue has no description for this one.'}</Text>}
      {card.subjects.length ? (
        <TagLinks label="Subjects" tags={card.subjects.slice(0, 6)} onPress={(subject) => { router.dismissAll(); router.push({ pathname: '/discover', params: { subject } }); }} />
      ) : null}
      {card.author_keys[0] ? <Button icon="search" title={`More by ${author}`} onPress={() => { router.dismissAll(); router.push({ pathname: '/discover', params: { author: card.author_keys[0], name: author } }); }} /> : null}
      {!owned ? (
        <Section title="Editions" note={card.exact ? 'The edition that ISBN belongs to. Pick another if yours is different.' : 'Pick yours to get its cover and page count.'}>
          {!showEditions ? (
            <>
              {card.exact ? <Editions list={[card.exact]} picked={shown?.key} onPick={setPicked} /> : null}
              <Button title={card.exact ? 'Show other editions' : 'Show editions'} onPress={() => setShowEditions(true)} />
            </>
          ) : editions.loading ? (
            <Loading label="Looking up editions" rows={2} />
          ) : editions.error ? (
            <Problem message={editions.error} onRetry={editions.reload} />
          ) : (
            <Editions list={editions.data ?? []} picked={shown?.key} onPick={setPicked} />
          )}
        </Section>
      ) : null}
    </Sheet>
  );
}
