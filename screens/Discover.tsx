// Discover, laid out like a store front: search on top, then shelves that scroll sideways. Popular right
// now, the next book in a series you are reading, more by authors you like, and books like ones you read.
// Searching, or arriving from a book page for its author or subject, shows a list instead.
import { FlashList } from '@shopify/flash-list';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, IconButton, Segments } from '../components/controls';
import { Cover } from '../components/Cover';
import { FoundRow } from '../components/FoundRow';
import { GLASS } from '../components/glass';
import { Icon } from '../components/Icon';
import { Empty, useSidePad } from '../components/layout';
import { PageTitle, TopBar } from '../components/Masthead';
import { Press } from '../components/Press';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { FLOOR, TabFloor } from '../components/ThumbBar';
import { useAsync } from '../hooks/useAsync';
import { remember } from '../lib/cards';
import { cardCover } from '../lib/catalog';
import { hideRec, unhideAll } from '../lib/db/write';
import { browse, forYou, popularNow, search, shelfSignature, type PickSection, type Shown, type Sort } from '../lib/discover';
import { haptic } from '../lib/haptics';
import { catalog } from '../lib/library';
import { takeScanned } from '../lib/scanned';
import { act, useLib, useStore } from '../lib/store';
import { radius, space, useColors } from '../theme';

type Mode = { kind: 'shelves' } | { kind: 'search'; q: string } | { kind: 'genre'; subject: string; name: string } | { kind: 'author'; key: string; name: string };
const KICKER: Record<PickSection['kind'], string> = { popular: 'This week', series: 'Your series', author: 'Authors you like', subject: 'Like what you read' };
const CARD = 112;

// Shelves only change when your books do (and the popular list every few hours), so keep the last answer.
let shelvesCache: { sig: string; data: { sections: PickSection[]; partial: boolean } } | null = null;

export default function Discover() {
  const lib = useLib();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ subject?: string; author?: string; name?: string }>();
  const [mode, setMode] = useState<Mode>({ kind: 'shelves' });
  const [text, setText] = useState('');
  const [sort, setSort] = useState<Sort>('popular');
  const [page, setPage] = useState(1);
  const [extra, setExtra] = useState<Shown[]>([]);
  const [moreState, setMoreState] = useState<'idle' | 'busy' | 'failed'>('idle');

  // Arriving from a book page: its author or a subject, as a list.
  useEffect(() => {
    if (params.author) setMode({ kind: 'author', key: params.author, name: params.name ?? 'this author' });
    else if (params.subject) setMode({ kind: 'genre', subject: params.subject, name: params.subject });
    else return;
    router.setParams({ author: undefined, subject: undefined, name: undefined });
  }, [params.author, params.subject, params.name, router]);

  // Back from the scanner: look the ISBN up like a typed one.
  useFocusEffect(
    useCallback(() => {
      const isbn = takeScanned();
      if (isbn) {
        setText(isbn);
        setMode({ kind: 'search', q: isbn });
      }
    }, []),
  );

  const load = (n: number) => {
    const now = useStore.getState().lib;
    if (mode.kind === 'search') return search(catalog, now, mode.q, n);
    if (mode.kind === 'genre') return browse(catalog, now, { subject: mode.subject, sort, page: n });
    if (mode.kind === 'author') return browse(catalog, now, { author: mode.key, sort, page: n });
    return Promise.resolve([] as Shown[]);
  };

  const signature = shelfSignature(lib);
  const key = mode.kind === 'shelves' ? `shelves:${signature}` : `${JSON.stringify(mode)}:${sort}`;
  const result = useAsync<{ sections?: PickSection[]; partial?: boolean; books?: Shown[] }>(async () => {
    if (mode.kind !== 'shelves') return { books: remember(await load(1)) };
    if (shelvesCache?.sig !== signature) {
      const now = useStore.getState().lib;
      const [popular, mine] = await Promise.allSettled([popularNow(catalog, now), forYou(catalog, now)]);
      if (popular.status === 'rejected' && mine.status === 'rejected') throw mine.reason;
      const sections = [...(popular.status === 'fulfilled' && popular.value.cards.length ? [popular.value] : []), ...(mine.status === 'fulfilled' ? mine.value.sections : [])];
      sections.forEach((s) => remember(s.cards));
      const partial = popular.status === 'rejected' || mine.status === 'rejected' || (mine.status === 'fulfilled' && mine.value.partial);
      shelvesCache = { sig: partial ? '' : signature, data: { sections, partial } };
    }
    return shelvesCache.data;
  }, key);

  useEffect(() => {
    setPage(1);
    setExtra([]);
    setMoreState('idle');
  }, [key]);

  const hidden = new Set(lib.hidden);
  const shelves = (result.data?.sections ?? []).map((s) => ({ ...s, cards: s.cards.filter((x) => !hidden.has(x.work)) })).filter((s) => s.cards.length);
  const list: Shown[] = [];
  if (mode.kind !== 'shelves') {
    const seen = new Set<string>();
    for (const card of [...(result.data?.books ?? []), ...extra]) {
      if (seen.has(card.work)) continue;
      seen.add(card.work);
      list.push(card);
    }
  }

  const more = async () => {
    setMoreState('busy');
    try {
      const next = remember(await load(page + 1));
      setExtra((x) => [...x, ...next]);
      setPage(page + 1);
      setMoreState('idle');
    } catch {
      setMoreState('failed');
    }
  };

  const submit = () => {
    const q = text.trim();
    setMode(q.length < 2 ? { kind: 'shelves' } : { kind: 'search', q });
  };
  const home = () => {
    setMode({ kind: 'shelves' });
    setText('');
  };
  const title = mode.kind === 'search' ? `Results for "${mode.q}"` : mode.kind === 'genre' ? mode.name : mode.kind === 'author' ? `By ${mode.name}` : '';
  const canMore = mode.kind !== 'shelves' && page < 8 && (result.data?.books?.length ?? 0) >= 8;
  const hide = (work: string) => {
    haptic.tap();
    act((db) => hideRec(db, work));
  };

  const header = (
    <View style={{ gap: space.md, paddingBottom: space.sm }}>
      <PageTitle label="From Open Library" title="Discover" />
      <Field
        label="Search Open Library"
        labelHidden
        placeholder="Title, author or ISBN"
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        returnKeyType="search"
        autoCorrect={false}
        style={{ borderRadius: radius.action }}
        trailing={
          {/* The same gap as the Books row, so the search button sits where the Books one does. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <IconButton icon="search" label="Search" filled onPress={submit} />
            {Platform.OS !== 'web' ? <IconButton icon="barcode" label="Scan a barcode" filled onPress={() => router.push('/scan')} /> : null}
          </View>
        }
      />
      {mode.kind !== 'shelves' ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md }}>
            <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">
              {title}
            </Text>
            <Button kind="text" title="Back to Discover" onPress={home} />
          </View>
          {mode.kind !== 'search' ? <Segments label="Sort" options={[['popular', 'Most read'], ['rated', 'Top rated'], ['new', 'Newest']]} value={sort} onChange={setSort} /> : null}
        </>
      ) : null}
      {result.loading ? <Loading label={mode.kind === 'shelves' ? 'Filling the shelves' : 'Asking Open Library'} /> : null}
      {result.error ? <Problem message={`${result.error} Everything else in the app works offline.`} onRetry={result.reload} /> : null}
    </View>
  );

  const bottom = space.xxl + (GLASS ? insets.bottom + FLOOR : 0);
  const side = useSidePad();

  return (
    <SafeAreaView edges={GLASS ? [] : ['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar />
      {mode.kind === 'shelves' ? (
        <ScrollView contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: side, paddingTop: space.xl, paddingBottom: bottom }}>
          {header}
          {!result.loading && !result.error && !shelves.length ? <Empty title="No shelves yet" body="Add or rate a few books and shelves picked from them appear here. Search for anything meanwhile." /> : null}
          {shelves.map((s, i) => (
            <View key={s.title} style={[{ gap: space.md, paddingTop: space.xl }, i > 0 && { marginTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="asterisk" size={11} color={c.accent} />
                  <Text variant="label" color="accent">
                    {KICKER[s.kind]}
                  </Text>
                </View>
                <Text variant="title" accessibilityRole="header">
                  {s.title}
                </Text>
                <Text variant="caption">{s.why}</Text>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -side }} contentContainerStyle={{ paddingHorizontal: side, gap: space.md }}>
                {s.cards.map((card) => (
                  <ShelfCard key={card.work} card={card} onOpen={() => router.push(`/found/${card.work}`)} onHide={() => hide(card.work)} />
                ))}
              </ScrollView>
            </View>
          ))}
          {!result.loading && !result.error ? (
            <View style={{ gap: space.sm, paddingTop: space.xl }}>
              {result.data?.partial ? <Text variant="caption" center>Some shelves could not be loaded.</Text> : null}
              <Text variant="caption" center>
                Press and hold a book to hide it.
              </Text>
              <Button kind="text" title="Refresh" onPress={() => { shelvesCache = null; result.reload(); }} />
              {lib.hidden.length ? <Button kind="text" title={`Bring back ${lib.hidden.length} hidden`} onPress={() => act(unhideAll)} /> : null}
            </View>
          ) : null}
        </ScrollView>
      ) : (
        <FlashList
          data={result.loading || result.error ? [] : list}
          keyExtractor={(card, n) => `${card.work}:${n}`}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: side, paddingTop: space.xl, paddingBottom: bottom }}
          extraData={lib}
          ListHeaderComponent={header}
          renderItem={({ item }) => <FoundRow card={item} />}
          ListEmptyComponent={result.loading || result.error ? null : <Empty title="Nothing found" body="Try fewer words, the author's name, or an ISBN." />}
          ListFooterComponent={
            canMore && !result.loading && !result.error ? (
              <View style={{ paddingTop: space.lg }}>
                <Button title={moreState === 'busy' ? 'Loading' : moreState === 'failed' ? 'That did not load. Try again' : 'Show more'} disabled={moreState === 'busy'} onPress={more} />
              </View>
            ) : null
          }
        />
      )}
      {GLASS ? <TabFloor /> : null}
    </SafeAreaView>
  );
}

/** One book face-out on a shelf: the cover, then title and author. Tap for the details; hold to hide it. */
function ShelfCard({ card, onOpen, onHide }: { card: Shown; onOpen: () => void; onHide: () => void }) {
  const owned = card.owned ? { want: 'On your list', current: 'Reading now', read: 'You read it' }[card.owned.shelf] : '';
  return (
    <Press
      accessibilityLabel={`${card.title} by ${card.author}${owned ? `. ${owned}` : ''}. More about this book`}
      accessibilityActions={[{ name: 'hide', label: 'Not for me' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'hide' && onHide()}
      onPress={onOpen}
      onLongPress={onHide}
      delayLongPress={450}
      scale={0.97}
      style={{ width: CARD, gap: space.xs, justifyContent: 'flex-start' }}
    >
      <Cover book={cardCover(card)} width={CARD} />
      <Text variant="label" color="ink" numberOfLines={2} style={{ marginTop: space.xs }}>
        {card.title}
      </Text>
      <Text variant="caption" numberOfLines={1}>
        {card.author}
      </Text>
    </Press>
  );
}
