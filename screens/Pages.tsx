// The pages of your copy: type them, or take them from your edition by ISBN or from the list.
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Field, IconButton } from '../components/controls';
import { Cover } from '../components/Cover';
import { Editions } from '../components/Editions';
import { PageField, pageValue, readPage, readWhole } from '../components/forms';
import { Row, Section, Sheet } from '../components/layout';
import { Loading } from '../components/states';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import type { Edition } from '../lib/catalog';
import { updateBook } from '../lib/db/write';
import { cardOf, readTypedIsbn } from '../lib/editions';
import { takeScanned } from '../lib/scanned';
import { haptic } from '../lib/haptics';
import { applyEdition, catalog } from '../lib/library';
import { act, useBook, useStore } from '../lib/store';
import type { Book } from '../lib/types';

export default function Pages() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return book ? <Form book={book} /> : <Sheet title="That book is gone" />;
}

type Lookup = { state: 'idle' } | { state: 'busy' } | { state: 'found'; work: string; edition: Edition } | { state: 'none' } | { state: 'problem'; message: string };

function Form({ book }: { book: Book }) {
  const close = useClose();
  const router = useRouter();
  const { error, attempt } = useAttempt();
  const [total, setTotal] = useState(book.total_pages ? String(book.total_pages) : '');
  const [current, setCurrent] = useState(pageValue(book.current_page));
  const [isbn, setIsbn] = useState('');
  const [lookup, setLookup] = useState<Lookup>({ state: 'idle' });

  // An edition chosen from the list changes the book underneath this sheet: show its numbers.
  useEffect(() => setTotal(book.total_pages ? String(book.total_pages) : ''), [book.total_pages]);
  useEffect(() => setCurrent(pageValue(book.current_page)), [book.current_page]);

  // Same rules as Edit details.
  const save = () =>
    attempt(() => {
      const pages = readWhole(total, 'Total pages');
      const page = readPage(current, pages, 'Current page');
      act((db) => updateBook(db, book.id, { total_pages: pages, current_page: page, confirm_pages: true }));
      haptic.tap();
      close();
    });

  const find = async (typed = isbn) => {
    let digits: string;
    try {
      digits = readTypedIsbn(typed);
    } catch (e) {
      setLookup({ state: 'problem', message: (e as Error).message });
      return;
    }
    setLookup({ state: 'busy' });
    try {
      const hit = await catalog.editionByIsbn(digits);
      setLookup(hit ? { state: 'found', ...hit } : { state: 'none' });
    } catch (e) {
      setLookup({ state: 'problem', message: (e as Error).message });
    }
  };

  // Back from the barcode scanner: put the ISBN in the field and look that edition up.
  useFocusEffect(
    useCallback(() => {
      const scanned = takeScanned();
      if (scanned) {
        setIsbn(scanned);
        void find(scanned);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const use = async (work: string, edition: Edition) => {
    setLookup({ state: 'busy' });
    try {
      await applyEdition(book.id, cardOf(book, work || book.meta?.work), edition);
      const now = useStore.getState().lib.books.find((b) => b.id === book.id);
      if (edition.pages && now?.total_pages !== edition.pages) {
        setLookup({ state: 'problem', message: `Kept ${now?.total_pages} pages: that edition has ${edition.pages}, fewer than you've already read. The cover and details are updated.` });
        return;
      }
      haptic.tap();
      close();
    } catch (e) {
      setLookup({ state: 'problem', message: (e as Error).message });
    }
  };

  return (
    <Sheet
      title="Pages"
      subtitle={book.title}
      closeLabel="Close without saving"
      footer={
        <>
          {error ? (
            <Text color="bad" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" title="Save pages" onPress={save} />
        </>
      }
    >
      <Field label="Pages in your copy" value={total} onChangeText={setTotal} keyboardType="number-pad" hint={book.meta?.pages_estimated ? "The catalogue guessed this. Check it against your book's last numbered page." : undefined} />
      <PageField label="Current page" value={current} onChange={setCurrent} total={Number(total) || 0} />

      <Section title="Your edition" note="Take the page count from the printing you own.">
        <Field
          label="ISBN"
          value={isbn}
          onChangeText={(t) => {
            setIsbn(t);
            if (lookup.state !== 'busy') setLookup({ state: 'idle' });
          }}
          onSubmitEditing={() => find()}
          returnKeyType="search"
          keyboardType="numbers-and-punctuation"
          autoCorrect={false}
          placeholder="978..."
          hint="By the barcode on the back, or on the copyright page."
          trailing={<IconButton icon="search" label="Find this edition" filled onPress={() => find()} />}
        />
        {Platform.OS !== 'web' ? <Button icon="barcode" title="Scan the barcode" onPress={() => router.push('/scan')} /> : null}
        {lookup.state === 'busy' ? <Loading label="Looking up that edition" /> : null}
        {lookup.state === 'problem' ? (
          <Text color="bad" accessibilityLiveRegion="polite">
            {lookup.message}
          </Text>
        ) : null}
        {lookup.state === 'none' ? <Text color="dim">Neither Open Library nor Google Books knows that ISBN. Pick from the editions below, or type the count above.</Text> : null}
        {lookup.state === 'found' ? (
          <View style={{ gap: 4 }}>
            <Text variant="caption">{lookup.edition.pages ? 'Tap it to use its page count and cover.' : "Neither Open Library nor Google Books lists this edition's page count. Tap it for its cover, then type the count above."}</Text>
            <Editions list={[lookup.edition]} picked={book.meta?.edition} onPick={(e) => use(lookup.work, e)} />
          </View>
        ) : null}
        <Row onPress={() => router.push(`/covers/${book.id}`)} label="Change the cover" chevron leading={<Cover book={book} size="s" />}>
          <Text variant="label" color="ink">
            Change cover
          </Text>
          <Text variant="caption">Pick from the book's official covers</Text>
        </Row>
        <Row onPress={() => router.push(`/edition/${book.id}`)} label="Browse the editions of this book" chevron>
          <Text variant="label" color="ink">
            Browse the editions
          </Text>
          <Text variant="caption">Publisher, year and page count for each</Text>
        </Row>
      </Section>
    </Sheet>
  );
}
