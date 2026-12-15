import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chips, Field, IconButton, Segments } from '../components/controls';
import { FoundRow } from '../components/FoundRow';
import { Icon } from '../components/Icon';
import { Empty } from '../components/layout';
import { GLASS } from '../components/glass';
import { PageTitle, TopBar } from '../components/Masthead';
import { FLOOR, TabFloor } from '../components/ThumbBar';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useAsync } from '../hooks/useAsync';
import { remember } from '../lib/cards';
import { browse, forYou, GENRES, search, shelfSignature, type PickSection, type Shown, type Sort } from '../lib/discover';
import { hideRec, unhideAll } from '../lib/db/write';
import { catalog } from '../lib/library';
import { act, useLib, useStore } from '../lib/store';
import { space, useColors } from '../theme';

type Mode = { kind: 'picks' } | { kind: 'search'; q: string } | { kind: 'genre'; subject: string; name: string } | { kind: 'author'; key: string; name: string };
const KIND: Record<PickSection['kind'], string> = { series: 'Series', author: 'Author', subject: 'Similar' };

type Item = { type: 'head'; title: string; why: string; kind: PickSection['kind']; first: boolean } | { type: 'card'; card: Shown; hideable: boolean };

// Picks only change when the shelves do, so keep the last answer for this visit.
let picksCache: { sig: string; data: { sections: PickSection[]; partial: boolean } } | null = null;

export default function Discover() {
  const lib = useLib();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ subject?: string; author?: string; name?: string }>();
  const [mode, setMode] = useState<Mode>({ kind: 'picks' });
  const [text, setText] = useState('');
  const [sort, setSort] = useState<Sort>('popular');
  const [page, setPage] = useState(1);
  const [extra, setExtra] = useState<Shown[]>([]);
  const [moreState, setMoreState] = useState<'idle' | 'busy' | 'failed'>('idle');

  // Arriving from a book page: a subject or an author to browse.
  useEffect(() => {
    if (params.author) setMode({ kind: 'author', key: params.author, name: params.name ?? 'this author' });
    else if (params.subject) setMode({ kind: 'genre', subject: params.subject, name: params.subject });
    else return;
    router.setParams({ author: undefined, subject: undefined, name: undefined });
  }, [params.author, params.subject, params.name, router]);

  const load = (n: number) => {
    const now = useStore.getState().lib;
    if (mode.kind === 'search') return search(catalog, now, mode.q, n);
    if (mode.kind === 'genre') return browse(catalog, now, { subject: mode.subject, sort, page: n });
    if (mode.kind === 'author') return browse(catalog, now, { author: mode.key, sort, page: n });
    return Promise.resolve([] as Shown[]);
  };

  const signature = shelfSignature(lib);
  const key = mode.kind === 'picks' ? `picks:${signature}` : `${JSON.stringify(mode)}:${sort}`;
  const result = useAsync<{ sections?: PickSection[]; partial?: boolean; books?: Shown[] }>(async () => {
    if (mode.kind !== 'picks') return { books: remember(await load(1)) };
    if (picksCache?.sig !== signature) {
      const data = await forYou(catalog, useStore.getState().lib);
      data.sections.forEach((s) => remember(s.cards));
      picksCache = { sig: data.partial ? '' : signature, data };
    }
    return picksCache.data;
  }, key);

  useEffect(() => {
    setPage(1);
    setExtra([]);
    setMoreState('idle');
  }, [key]);

  const hidden = new Set(lib.hidden);
  const items: Item[] = [];
  if (mode.kind === 'picks') {
    for (const s of result.data?.sections ?? []) {
      const list = s.cards.filter((x) => !hidden.has(x.work)).slice(0, s.kind === 'series' ? 3 : 4);
      if (!list.length) continue;
      items.push({ type: 'head', title: s.title, why: s.why, kind: s.kind, first: !items.length });
      for (const card of list) items.push({ type: 'card', card, hideable: true });
    }
  } else {
    const seen = new Set<string>();
    for (const card of [...(result.data?.books ?? []), ...extra]) {
      if (seen.has(card.work)) continue;
      seen.add(card.work);
      items.push({ type: 'card', card, hideable: false });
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
    setMode(q.length < 2 ? { kind: 'picks' } : { kind: 'search', q });
  };
  const title = mode.kind === 'search' ? `Results for "${mode.q}"` : mode.kind === 'genre' ? mode.name : mode.kind === 'author' ? `By ${mode.name}` : '';
  const canMore = mode.kind !== 'picks' && page < 8 && (result.data?.books?.length ?? 0) >= 8;

  return (
    <SafeAreaView edges={GLASS ? [] : ['bottom']} style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar />
      <FlashList
        data={result.loading || result.error ? [] : items}
        keyExtractor={(i, n) => (i.type === 'head' ? `h:${i.title}` : `${i.card.work}:${n}`)}
        getItemType={(i) => i.type}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: space.side, paddingTop: space.xl, paddingBottom: space.xxl + (GLASS ? insets.bottom + FLOOR : 0) }}
        extraData={lib}
        ListHeaderComponent={
          <View style={{ gap: space.md, paddingBottom: space.sm }}>
            <PageTitle label="From Open Library" title="Discover" />
            <Field
              label="Search Open Library"
              placeholder="Title, author or ISBN"
              value={text}
              onChangeText={setText}
              onSubmitEditing={submit}
              returnKeyType="search"
              autoCorrect={false}
              trailing={<IconButton icon="search" label="Search" filled onPress={submit} />}
            />
            <Chips
              options={GENRES}
              value={mode.kind === 'genre' ? mode.subject : null}
              onChange={(subject) => setMode({ kind: 'genre', subject, name: GENRES.find((g) => g[0] === subject)![1] })}
            />
            {mode.kind !== 'picks' ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.md }}>
                  <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">
                    {title}
                  </Text>
                  <Button kind="text" title="Back to picks" onPress={() => { setMode({ kind: 'picks' }); setText(''); }} />
                </View>
                {mode.kind !== 'search' ? <Segments label="Sort" options={[['popular', 'Most read'], ['rated', 'Top rated'], ['new', 'Newest']]} value={sort} onChange={setSort} /> : null}
              </>
            ) : null}
            {result.loading ? <Loading label={mode.kind === 'picks' ? 'Reading your shelves' : 'Asking Open Library'} /> : null}
            {result.error ? <Problem message={`${result.error} Everything else in the app works offline.`} onRetry={result.reload} /> : null}
          </View>
        }
        renderItem={({ item }) =>
          item.type === 'head' ? (
            <View style={[{ paddingTop: space.xl, paddingBottom: space.sm, gap: 2 }, !item.first && { marginTop: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.line }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name="asterisk" size={11} color={c.accent} />
                <Text variant="label" color="accent">
                  {KIND[item.kind]}
                </Text>
              </View>
              <Text variant="title" accessibilityRole="header">
                {item.title}
              </Text>
              <Text variant="caption">{item.why}</Text>
            </View>
          ) : (
            <FoundRow card={item.card} onHide={item.hideable ? () => act((db) => hideRec(db, item.card.work)) : undefined} />
          )
        }
        ListEmptyComponent={
          result.loading || result.error ? null : mode.kind === 'picks' ? (
            <Empty title="No picks yet" body="Add or rate a few books and picks based on them appear here. Search or choose a genre to start." />
          ) : (
            <Empty title="Nothing found" body="Try fewer words, the author's name, or an ISBN." />
          )
        }
        ListFooterComponent={
          result.loading || result.error ? null : (
            <View style={{ gap: space.sm, paddingTop: space.lg }}>
              {canMore ? <Button title={moreState === 'busy' ? 'Loading' : moreState === 'failed' ? 'That did not load. Try again' : 'Show more'} disabled={moreState === 'busy'} onPress={more} /> : null}
              {mode.kind === 'picks' ? (
                <>
                  {result.data?.partial ? <Text variant="caption" center>Some picks could not be loaded.</Text> : null}
                  <Button kind="text" title="Refresh picks" onPress={() => { picksCache = null; result.reload(); }} />
                  {lib.hidden.length ? <Button kind="text" title={`Bring back ${lib.hidden.length} hidden`} onPress={() => act(unhideAll)} /> : null}
                </>
              ) : null}
            </View>
          )
        }
      />
      {GLASS ? <TabFloor /> : null}
    </SafeAreaView>
  );
}
