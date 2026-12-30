import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Button } from '../components/controls';
import { AboutBook, BookHead, MoreByAuthor } from '../components/BookInfo';
import { Editions } from '../components/Editions';
import { AddButton, useTimeToRead } from '../components/FoundRow';
import { Section, Sheet } from '../components/layout';
import { Ratings } from '../components/Ratings';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useAsync } from '../hooks/useAsync';
import { infoOfCard } from '../lib/bookInfo';
import { cards } from '../lib/cards';
import { cardCover, coverRef, shownCover, type Card, type Edition } from '../lib/catalog';
import { rankRatings } from '../lib/google';
import { ownedBook } from '../lib/discover';
import { addFromCatalog, catalog } from '../lib/library';
import { useLib } from '../lib/store';

export default function Found() {
  const { work } = useLocalSearchParams<{ work: string }>();
  const full = useAsync(() => catalog.detail(work), work);
  const seen = cards.get(work);
  // The work's details, but the seen card's own printing: a scanned ISBN keeps its edition, cover and publisher.
  const card: Card | null = seen
    ? {
        ...seen,
        ...(full.data ?? {}),
        // The search index can miss a work its own record has; the author already on screen stays.
        author: full.data?.author || seen.author,
        author_keys: full.data?.author_keys.length ? full.data.author_keys : seen.author_keys,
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
  const pages = shown?.pages || card.pages;
  const time = useTimeToRead(pages);
  const owned = ownedBook(lib.books, card);
  // A shelved book looks as it does on the shelf. Otherwise a printing in hand (scanned or picked) shows its own
  // cover, and anything else the book's default, as on every other screen.
  const cover = owned
    ? owned
    : shown && coverRef(shown)
      ? { title: card.title, fixed: true, ...shownCover({ ...shown, coverId: shown.coverId || card.coverId }) }
      : cardCover({ ...card, exact: undefined });
  const facts = infoOfCard(card, shown);
  // A book only Google lists names its author without a key, so Open Library is asked for one. Until it answers, or
  // when it knows no such author, the name is plain text.
  const nameless = !loading && !facts.authorKey ? facts.author.split(',')[0] : '';
  const looked = useAsync(nameless ? () => catalog.authorKey(nameless) : null, nameless);
  const info = { ...facts, authorKey: facts.authorKey || looked.data || '' };
  // Every link out closes the sheet first, so its page opens over Discover rather than under the sheet.
  const close = () => router.dismissAll();

  const addPicked = async () => {
    setBusy(true);
    await addFromCatalog(card, picked!).catch(() => {});
    setBusy(false);
  };

  return (
    <Sheet footer={picked && picked.key !== card.exact?.key && !owned ? <Button kind="primary" title={busy ? 'Adding' : 'Add this edition to Want to Read'} disabled={busy} onPress={addPicked} /> : <AddButton card={card} />}>
      <BookHead info={info} cover={cover} before={close}>
        {pages ? (
          <Text variant="label" color="ink">
            {shown?.pages ? `${pages} pages in this edition` : `About ${pages} pages`}
          </Text>
        ) : null}
        {time ? <Text variant="caption">{time}</Text> : null}
      </BookHead>
      <AboutBook info={info} before={close} missing={loading ? 'Fetching the description.' : failed ? 'Description unavailable right now.' : 'The catalogue has no description for this one.'} />
      <Section title="Ratings and reviews">
        {loading && !card.ratings?.length ? <Loading label="Asking for ratings" rows={1} /> : <Ratings book={card} ratings={card.ratings} stars={card.stars} />}
      </Section>
      <MoreByAuthor info={info} before={close} />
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
