import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { Cover } from '../components/Cover';
import { Editions } from '../components/Editions';
import { Row, Sheet } from '../components/layout';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { useAsync } from '../hooks/useAsync';
import type { Card, Edition } from '../lib/catalog';
import { pickCover } from '../lib/covers';
import { updateBook } from '../lib/db/write';
import { search } from '../lib/discover';
import { haptic } from '../lib/haptics';
import { applyEdition, catalog } from '../lib/library';
import { act, useBook, useStore } from '../lib/store';
import type { Book } from '../lib/types';

export default function EditionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return book ? <Picker book={book} /> : <Sheet title="That book is gone" />;
}

function Picker({ book }: { book: Book }) {
  const close = useClose();
  const [matched, setMatched] = useState<Card | null>(null);
  const [searching, setSearching] = useState(!book.meta?.work);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState('');
  const work = matched?.work ?? (searching ? undefined : book.meta?.work);
  const card: Card = matched ?? {
    work: book.meta?.work ?? '', title: book.title, author: book.author, series: book.series ?? null, subjects: book.meta?.subjects ?? [],
    author_keys: book.meta?.author_keys ?? [], year: book.meta?.year ?? 0, pages: 0, rating: book.meta?.rating ?? 0, ratings_count: book.meta?.ratings_count ?? 0,
    readers: 0, editions: 0, coverId: null, edition: '', isbn: '', languages: [], foreign: false, series_key: book.meta?.series_key ?? '',
  };

  const editions = useAsync(work ? () => catalog.editions(work) : null, work ?? '');
  const results = useAsync(work ? null : () => search(catalog, useStore.getState().lib, `${book.title.split(':')[0]} ${book.author.split(',')[0]}`), work ? 'off' : 'search');

  const choose = async (edition: Edition) => {
    setBusy(true);
    setFailed('');
    try {
      await applyEdition(book.id, card, edition);
      haptic.tap();
      close();
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const fromFiles = async () => {
    setFailed('');
    try {
      const cover = await pickCover();
      if (!cover) return;
      act((db) => updateBook(db, book.id, { cover }));
      close();
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Sheet title="Edition and cover" subtitle={book.title}>
      {failed ? <Text color="bad">{failed}</Text> : null}
      <View style={{ gap: 8 }}>
        <Button title="Use an image from Files" onPress={fromFiles} />
        {book.cover ? <Button kind="text" title="Remove the cover" onPress={() => act((db) => updateBook(db, book.id, { cover: '' }))} /> : null}
      </View>
      {busy ? <Loading label="Saving that edition" /> : null}
      {work ? (
        <>
          <Text color="dim">Choosing one replaces the cover, and the page count when the edition lists it.</Text>
          {editions.loading ? <Loading label="Looking up editions" /> : editions.error ? <Problem message={editions.error} onRetry={editions.reload} /> : <Editions list={editions.data ?? []} picked={book.meta?.edition} onPick={choose} />}
          <Button kind="text" title="Not the right book? Search again" onPress={() => { setMatched(null); setSearching(true); }} />
        </>
      ) : results.loading ? (
        <Loading label="Looking it up" />
      ) : results.error ? (
        <Problem message={results.error} onRetry={results.reload} />
      ) : results.data?.length ? (
        <>
          <Text color="dim">Which book is it?</Text>
          {results.data.slice(0, 8).map((c) => (
            <Row key={c.work} onPress={() => { setMatched(c); setSearching(false); }} label={`${c.title} by ${c.author}`} leading={<Cover book={{ title: c.title, cover: c.coverId ? `ol:${c.coverId}` : '' }} />} chevron>
              <Text variant="heading">{c.title}</Text>
              <Text variant="caption">{[c.author, c.year || ''].filter(Boolean).join(', ')}</Text>
            </Row>
          ))}
        </>
      ) : (
        <Text color="dim">Open Library has no match for this title.</Text>
      )}
    </Sheet>
  );
}
