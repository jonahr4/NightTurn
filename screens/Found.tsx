import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chips } from '../components/controls';
import { Cover } from '../components/Cover';
import { Editions } from '../components/Editions';
import { AddButton, readerRating, useTimeToRead } from '../components/FoundRow';
import { Section, Sheet } from '../components/layout';
import { Ratings } from '../components/Ratings';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useAsync } from '../hooks/useAsync';
import { cards } from '../lib/cards';
import { coverRef, shownCover, type Card, type Edition } from '../lib/catalog';
import { rankRatings } from '../lib/google';
import { ownedBook } from '../lib/discover';
import { addFromCatalog, catalog } from '../lib/library';
import { useLib } from '../lib/store';
import { space } from '../theme';

export default function Found() {
  const { work } = useLocalSearchParams<{ work: string }>();
  const full = useAsync(() => catalog.detail(work), work);
  const seen = cards.get(work);
  // The work's details, but the seen card's own printing: a scanned ISBN keeps its edition, cover and publisher.
  const card: Card | null = seen
    ? {
        ...seen,
        ...(full.data ?? {}),
        series: seen.series || full.data?.series || null,
        pages: seen.pages || full.data?.pages || 0,
        isbn: seen.isbn || full.data?.isbn || '',
        edition: seen.edition || full.data?.edition || '',
        publisher: seen.publisher || full.data?.publisher,
        coverId: seen.coverId || full.data?.coverId || null,
        cover: seen.cover || full.data?.cover,
        ratings: rankRatings([...(seen.ratings ?? []), ...(full.data?.ratings ?? [])]),
        exact: seen.exact,
      }
    : full.data;
  if (!card) {
    return (
      <Sheet title="Looking it up">
        {full.error ? <Problem message={full.error} onRetry={full.reload} /> : <Loading label="Looking up the book" rows={1} />}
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
  // With no printing in hand, the cover is the one adding the book would give it: the publisher's artwork first.
  const best = useAsync(shown ? null : () => catalog.bestCover(card), shown ? '' : card.work);
  const cover =
    shown && coverRef(shown)
      ? shownCover({ ...shown, coverId: shown.coverId || card.coverId })
      : best.loading
        ? { cover: '' }
        : best.data
          ? { cover: best.data, fallback: shownCover(card).cover }
          : shownCover(card);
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
        <Cover book={{ title: card.title, ...cover }} size="xl" />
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
        <Chips options={card.subjects.slice(0, 6).map((s) => [s, s])} value={null} onChange={(subject) => { router.dismissAll(); router.push({ pathname: '/discover', params: { subject } }); }} />
      ) : null}
      <Section title="Ratings and reviews">
        {loading && !card.ratings?.length ? <Loading label="Asking for ratings" rows={1} /> : <Ratings book={card} ratings={card.ratings} stars={card.stars} />}
      </Section>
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
