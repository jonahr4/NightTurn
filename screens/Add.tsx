import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Field, IconButton, Segments } from '../components/controls';
import { FoundRow } from '../components/FoundRow';
import { readWhole } from '../components/forms';
import { Sheet } from '../components/layout';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useAttempt } from '../hooks';
import { useAsync } from '../hooks/useAsync';
import { remember } from '../lib/cards';
import { uid } from '../lib/clean';
import { addBook } from '../lib/db/write';
import { search } from '../lib/discover';
import { takeScanned } from '../lib/scanned';
import { haptic } from '../lib/haptics';
import { catalog, enrich } from '../lib/library';
import { canMeasure } from '../lib/reader';
import { act, useStore } from '../lib/store';
import { SHELVES, SHELF_NAMES, type Shelf } from '../lib/types';

export default function Add() {
  const router = useRouter();
  const [way, setWay] = useState<'search' | 'hand'>('search');
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const results = useAsync(query ? async () => remember(await search(catalog, useStore.getState().lib, query)) : null, query);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [shelf, setShelf] = useState<Shelf>('want');
  const { error, attempt } = useAttempt();

  const save = (measure = false) =>
    attempt(() => {
      const total = readWhole(pages, 'Total pages');
      const id = uid('b');
      act((db) => addBook(db, { id, title, author, total_pages: total, shelf }));
      haptic.tap();
      enrich();
      router.back();
      router.push(`/book/${id}`);
      if (measure) router.push(`/measure/${id}`);
    });

  const go = () => setQuery(text.trim().length >= 2 ? text.trim() : '');

  // Back from the scanner: look the ISBN up like a typed one.
  useFocusEffect(
    useCallback(() => {
      const isbn = takeScanned();
      if (isbn) {
        setWay('search');
        setText(isbn);
        setQuery(isbn);
      }
    }, []),
  );

  return (
    <Sheet
      title="Add a book"
      footer={
        way === 'hand' ? (
          <>
            {error ? <Text color="bad">{error}</Text> : null}
            <Button kind="primary" title="Add book" onPress={() => save()} />
            {canMeasure() ? <Button kind="text" title="Add, then scan pages to measure it" onPress={() => save(true)} /> : null}
          </>
        ) : undefined
      }
    >
      <Segments label="How to add" options={[['search', 'Search'], ['hand', 'By hand']]} value={way} onChange={setWay} />
      {way === 'search' ? (
        <>
          <Field label="Title, author or ISBN" value={text} onChangeText={setText} onSubmitEditing={go} returnKeyType="search" autoCorrect={false} autoFocus trailing={<IconButton icon="search" label="Search" filled onPress={go} />} />
          {Platform.OS !== 'web' ? <Button icon="barcode" title="Scan the barcode" onPress={() => router.push('/scan')} /> : null}
          {results.loading ? <Loading label="Searching" /> : null}
          {results.error ? <Problem message={`${results.error} You can still add it by hand.`} onRetry={results.reload} /> : null}
          {results.data?.length === 0 ? <Text color="dim">No match. Try the author's name or the ISBN, or add it by hand.</Text> : null}
          <View>
            {results.data?.slice(0, 12).map((c) => (
              <FoundRow key={c.work} card={c} />
            ))}
          </View>
        </>
      ) : (
        <>
          <Field label="Title" value={title} onChangeText={setTitle} autoCapitalize="words" />
          <Field label="Author" value={author} onChangeText={setAuthor} autoCapitalize="words" textContentType="name" />
          <Field label="Total pages (optional)" value={pages} onChangeText={setPages} keyboardType="number-pad" />
          <Segments label="Shelf" options={SHELVES.map((s) => [s, SHELF_NAMES[s]])} value={shelf} onChange={setShelf} />
        </>
      )}
    </Sheet>
  );
}
