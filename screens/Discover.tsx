// Discover, laid out like a store front: search on top, then shelves that scroll sideways. Popular right
// now, the next book in a series you are reading, more by authors you like, and books like ones you read.
// Searching shows a list instead. An author's or a subject's books have a page of their own (screens/By).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Field, IconButton } from '../components/controls';
import { Cover } from '../components/Cover';
import { FoundList } from '../components/FoundList';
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
import { forYou, popularNow, search, shelfSignature, type PickSection, type Shown } from '../lib/discover';
import { haptic } from '../lib/haptics';
import { catalog } from '../lib/library';
import { takeScanned } from '../lib/scanned';
import { act, useLib, useStore } from '../lib/store';
import { radius, space, useColors } from '../theme';

type Mode = { kind: 'shelves' } | { kind: 'search'; q: string };
const KICKER: Record<PickSection['kind'], string> = { popular: 'This week', series: 'Your series', author: 'Authors you like', subject: 'Like what you read' };
const CARD = 112;

// Shelves only change when your books do (and the popular list every few hours), so keep the last answer.
let shelvesCache: { sig: string; data: { sections: PickSection[]; partial: boolean } } | null = null;

export default function Discover() {
  const lib = useLib();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>({ kind: 'shelves' });
  const [text, setText] = useState('');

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

  const signature = shelfSignature(lib);
  const shelving = mode.kind === 'shelves';
  const fill = async (): Promise<{ sections: PickSection[]; partial: boolean }> => {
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
  };
  const result = useAsync(shelving ? fill : null, shelving ? `shelves:${signature}` : 'search');

  const hidden = new Set(lib.hidden);
  const shelves = (result.data?.sections ?? []).map((s) => ({ ...s, cards: s.cards.filter((x) => !hidden.has(x.work)) })).filter((s) => s.cards.length);

  const submit = () => {
    const q = text.trim();
    setMode(q.length < 2 ? { kind: 'shelves' } : { kind: 'search', q });
  };
  const home = () => {
    setMode({ kind: 'shelves' });
    setText('');
  };
  const hide = (work: string) => {
    haptic.tap();
    act((db) => hideRec(db, work));
  };

  const header = (
    <>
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
          // The same gap as the Books row, so the search button sits where the Books one does.
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <IconButton icon="search" label="Search" filled onPress={submit} />
            {Platform.OS !== 'web' ? <IconButton icon="barcode" label="Scan a barcode" filled onPress={() => router.push('/scan')} /> : null}
          </View>
        }
      />
      {mode.kind === 'search' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md }}>
          <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">
            {`Results for "${mode.q}"`}
          </Text>
          <Button kind="text" title="Back to Discover" onPress={home} />
        </View>
      ) : null}
    </>
  );

  const bottom = space.xxl + (GLASS ? insets.bottom + FLOOR : 0);
  const side = useSidePad();

  return (
    <SafeAreaView edges={GLASS ? [] : ['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar />
      {mode.kind === 'shelves' ? (
        <ScrollView contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: side, paddingTop: space.xl, paddingBottom: bottom }}>
          <View style={{ gap: space.md, paddingBottom: space.sm }}>
            {header}
            {result.loading ? <Loading label="Filling the shelves" /> : null}
            {result.error ? <Problem message={`${result.error} Everything else in the app works offline.`} onRetry={result.reload} /> : null}
          </View>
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
        <FoundList id={mode.q} load={(page) => search(catalog, useStore.getState().lib, mode.q, page)} head={header} top={space.xl} bottom={bottom} />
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
