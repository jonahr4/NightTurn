import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookRow } from '../components/BookRow';
import { Button, Field, IconButton, Segments } from '../components/controls';
import { Cover } from '../components/Cover';
import { Empty, Meter } from '../components/layout';
import { Masthead } from '../components/Masthead';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { ThumbBar } from '../components/ThumbBar';
import { percentOf } from '../lib/format';
import { forecast } from '../lib/insights';
import { inRows } from '../lib/rows';
import { useLib } from '../lib/store';
import { SHELF_NAMES, type Book, type Shelf } from '../lib/types';
import { space, useColors } from '../theme';

type Group = 'recent' | 'author' | 'series';
type Item = { type: 'head'; name: string; count: number } | { type: 'book'; book: Book };
type Shown = Item | { type: 'row'; members: Extract<Item, { type: 'book' }>[] };
type Look = 'list' | 'covers';

const PER_ROW = 3;
// Remembered while the app is open, so switching tabs keeps the choice.
let lastLook: Look = 'list';

const EMPTY: Record<Shelf, [string, string]> = {
  current: ['Nothing in progress', 'Pick something from Want to Read.'],
  want: ['Your list is empty', 'Find the next one in Discover, or add a book you have.'],
  read: ['No finished books yet', 'They will line up here. A Goodreads import in Settings brings in the ones you have already read.'],
};

const NO_SERIES = 'Not in a series';

function arrange(list: Book[], group: Group): Item[] {
  if (group === 'recent') return list.map((book) => ({ type: 'book', book }));
  const key = (b: Book) => (group === 'author' ? b.author || 'Unknown author' : b.series?.name || NO_SERIES);
  const sortName = (name: string) => (group === 'author' ? name.split(',')[0].trim().split(' ').pop()! : name);
  const groups = new Map<string, Book[]>();
  for (const b of list) groups.set(key(b), [...(groups.get(key(b)) ?? []), b]);
  return [...groups.entries()]
    .sort((a, b) => Number(a[0] === NO_SERIES) - Number(b[0] === NO_SERIES) || sortName(a[0]).localeCompare(sortName(b[0])))
    .flatMap(([name, books]) => [
      { type: 'head', name, count: books.length } as Item,
      ...books
        .sort((a, b) => (a.series?.name || '').localeCompare(b.series?.name || '') || (a.series?.position || 99) - (b.series?.position || 99))
        .map((book) => ({ type: 'book', book }) as Item),
    ]);
}

export default function Books() {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [shelf, setShelf] = useState<Shelf>('current');
  const [group, setGroup] = useState<Group>('recent');
  const [query, setQuery] = useState('');
  const [look, setLookState] = useState<Look>(lastLook);
  const setLook = (l: Look) => {
    lastLook = l;
    setLookState(l);
  };
  const { width: screen } = useWindowDimensions();
  const coverWidth = Math.floor((Math.min(screen, 600) - space.side * 2 - space.md * (PER_ROW - 1)) / PER_ROW);

  const onShelf = useMemo(() => {
    const list = lib.books.filter((b) => b.shelf === shelf);
    if (shelf === 'read') list.sort((a, b) => b.finished.localeCompare(a.finished));
    return list;
  }, [lib.books, shelf]);
  const needle = query.trim().toLowerCase();
  const shown = needle ? onShelf.filter((b) => `${b.title} ${b.author} ${b.series?.name ?? ''}`.toLowerCase().includes(needle)) : onShelf;
  const items: Shown[] = look === 'covers' ? inRows(arrange(shown, group), (i): i is Extract<Item, { type: 'book' }> => i.type === 'book', PER_ROW) : arrange(shown, group);
  const open = useCallback((id: string) => router.push(`/book/${id}`), [router]);
  const count = (s: Shelf) => lib.books.filter((b) => b.shelf === s).length;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlashList
        data={items}
        keyExtractor={(i) => (i.type === 'head' ? `h:${i.name}` : i.type === 'row' ? `r:${i.members[0].book.id}` : i.book.id)}
        getItemType={(i) => i.type}
        contentInsetAdjustmentBehavior="never"
        // FlashList keeps the first visible book in place when the data changes. Switching to
        // By author or By series puts a heading above that book, so the list scrolled down and
        // hid the controls under the header. Regrouping should leave the list where it is.
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.side, paddingTop: insets.top + space.md, paddingBottom: space.xl }}
        extraData={lib.sessions}
        ListHeaderComponent={
          <View style={{ gap: space.md, paddingBottom: space.sm }}>
            <Masthead label={SHELF_NAMES[shelf]} title="Books" />
            {onShelf.length > 6 ? <Field label="Search this shelf" value={query} onChangeText={setQuery} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search" /> : null}
            {onShelf.length > 1 ? (
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Segments label="Group books" options={[['recent', 'In order'], ['author', 'By author'], ['series', 'By series']]} value={group} onChange={setGroup} />
                </View>
                <IconButton icon={look === 'list' ? 'grid' : 'list'} label={look === 'list' ? 'Show covers' : 'Show as a list'} filled onPress={() => setLook(look === 'list' ? 'covers' : 'list')} />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          needle ? (
            <Empty title="No match on this shelf" />
          ) : (
            <Empty title={EMPTY[shelf][0]} body={EMPTY[shelf][1]}>
              {shelf === 'want' ? <Button title="Open Discover" onPress={() => router.push('/discover')} /> : null}
              {lib.books.length === 0 ? <Button kind="primary" title="Add a book" onPress={() => router.push('/add')} /> : null}
            </Empty>
          )
        }
        renderItem={({ item }) =>
          item.type === 'head' ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: space.lg }}>
              <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>
                {item.name}
              </Text>
              <Text variant="caption">{item.count}</Text>
            </View>
          ) : item.type === 'row' ? (
            <View style={{ flexDirection: 'row', gap: space.md, paddingTop: space.md }}>
              {item.members.map(({ book: b }) => (
                <Press key={b.id} onPress={() => open(b.id)} accessibilityLabel={`${b.title}${b.author ? `, ${b.author}` : ''}${b.shelf === 'current' && b.total_pages ? `, ${percentOf(b.current_page, b.total_pages)}% read` : ''}`} style={{ width: coverWidth, gap: 6 }}>
                  <Cover book={b} width={coverWidth} />
                  {b.shelf === 'current' && b.total_pages ? <Meter value={b.current_page} max={b.total_pages} label={`${b.title} progress`} /> : null}
                  <Text variant="caption" numberOfLines={2}>
                    {b.title}
                  </Text>
                </Press>
              ))}
            </View>
          ) : (
            <BookRow book={item.book} secondsLeft={item.book.shelf === 'current' ? forecast(lib, item.book)?.seconds : null} onPress={open} />
          )
        }
      />
      <ThumbBar action={<IconButton icon="plus" label="Add a book" filled color={c.accent} onPress={() => router.push('/add')} />}>
        <Segments label="Shelf" options={(['current', 'want', 'read'] as Shelf[]).map((s) => [s, `${s === 'want' ? 'Want' : SHELF_NAMES[s]} ${count(s)}`])} value={shelf} onChange={(s) => { setShelf(s); setQuery(''); }} />
      </ThumbBar>
    </View>
  );
}
