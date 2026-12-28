// Edit a book, in one sheet: its title and author, the pages of your copy (typed, or taken from your
// edition by ISBN or from the list), its cover, series, finish date, and the way to remove it.
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { confirmRemove, useTimed } from '../components/BookActions';
import { Button, Field, IconButton } from '../components/controls';
import { Cover } from '../components/Cover';
import { DateField } from '../components/DateField';
import { Editions } from '../components/Editions';
import { PageField, pageValue, readPage, readWhole } from '../components/forms';
import { Row, Section, Sheet } from '../components/layout';
import { Loading } from '../components/states';
import { Text } from '../components/Text';
import { useAttempt, useClose } from '../hooks';
import type { Edition } from '../lib/catalog';
import { dayOf } from '../lib/dates';
import { updateBook } from '../lib/db/write';
import { cardOf, readTypedIsbn } from '../lib/editions';
import { plural } from '../lib/format';
import { haptic } from '../lib/haptics';
import { applyEdition, catalog } from '../lib/library';
import { REMOVE_LABEL } from '../lib/remove';
import { takeScanned } from '../lib/scanned';
import { act, useBook, useLib, useStore } from '../lib/store';
import type { Book } from '../lib/types';
import { space } from '../theme';

export default function EditBook() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return book ? <Form book={book} /> : <Sheet title="That book is gone" />;
}

/** Under the button: what removing does, before you press it. */
const removeNote = (sessions: number) => (sessions ? `Takes it out of your library, with its ${plural(sessions, 'reading session')} and notes.` : 'Takes it out of your library, with any notes.');

type Lookup = { state: 'idle' } | { state: 'busy' } | { state: 'found'; work: string; edition: Edition } | { state: 'none' } | { state: 'problem'; message: string };

function Form({ book }: { book: Book }) {
  const close = useClose();
  const router = useRouter();
  const lib = useLib();
  const timed = useTimed(book);
  const { error, attempt } = useAttempt();
  const [title, setTitle] = useState(book.title);
  const [author, setAuthor] = useState(book.author);
  const [total, setTotal] = useState(book.total_pages ? String(book.total_pages) : '');
  const [current, setCurrent] = useState(pageValue(book.current_page));
  const [series, setSeries] = useState(book.series?.name ?? '');
  const [position, setPosition] = useState(book.series?.position ? String(book.series.position) : '');
  const [finished, setFinished] = useState(book.finished);
  const [isbn, setIsbn] = useState('');
  const [lookup, setLookup] = useState<Lookup>({ state: 'idle' });

  // An edition chosen from the list changes the book underneath this sheet: show its numbers and names.
  useEffect(() => setTotal(book.total_pages ? String(book.total_pages) : ''), [book.total_pages]);
  useEffect(() => setCurrent(pageValue(book.current_page)), [book.current_page]);
  useEffect(() => setTitle(book.title), [book.title]);
  useEffect(() => setAuthor(book.author), [book.author]);

  const save = () =>
    attempt(() => {
      const pages = readWhole(total, 'Total pages');
      // Percent refers to the total being saved.
      const page = readPage(current, pages, 'Current page');
      if (position.trim() && !(Number(position) > 0)) throw new Error('Book number is a number, or empty.');
      act((db) =>
        updateBook(db, book.id, {
          title,
          author,
          total_pages: pages,
          current_page: page,
          series: series.trim() ? { name: series, position: Number(position) || null } : null,
          confirm_pages: true,
          ...(book.shelf === 'read' && finished ? { finished } : {}),
        }),
      );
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
      title="Edit details"
      subtitle={book.title}
      closeLabel="Close without saving"
      footer={
        <>
          {error ? (
            <Text color="bad" accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Button kind="primary" title="Save changes" onPress={save} />
        </>
      }
    >
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field label="Author" value={author} onChangeText={setAuthor} autoCapitalize="words" textContentType="name" />
      <Field label="Pages in your copy" value={total} onChangeText={setTotal} keyboardType="number-pad" hint={book.meta?.pages_estimated ? "The catalogue guessed this. Check it against your book's last numbered page." : undefined} />
      <PageField label="Current page" value={current} onChange={setCurrent} total={Number(total) || 0} />

      <Section title="Your edition" note="Take the page count and cover from the printing you own.">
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

      <Field label="Series" value={series} onChangeText={setSeries} placeholder="None" />
      <Field label="Book number in the series" value={position} onChangeText={setPosition} keyboardType="decimal-pad" />
      {book.shelf === 'read' ? <DateField label={finished ? 'Finished on' : 'Finished on (not recorded)'} value={finished} max={dayOf()} onChange={setFinished} /> : null}
      {/* The one way off the shelf, the same as the long press on Books and the book page. */}
      <View style={{ gap: space.xs, paddingTop: space.lg }}>
        <Button kind="danger" title={REMOVE_LABEL} disabled={timed} onPress={() => confirmRemove(book, close)} />
        <Text variant="caption" center>
          {timed ? 'The timer is running on this book. Stop it to remove the book.' : removeNote(lib.sessions.filter((s) => s.book_id === book.id).length)}
        </Text>
      </View>
    </Sheet>
  );
}
