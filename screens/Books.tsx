import { FlashList } from '@shopify/flash-list';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { BookHold } from '../components/BookActions';
import { BookRow } from '../components/BookRow';
import { Button, IconButton, SearchBox, Segments } from '../components/controls';
import { MenuRow, OptionList } from '../components/OptionList';
import { Cover } from '../components/Cover';
import { entrance } from '../components/entrance';
import { Icon } from '../components/Icon';
import { COLUMN, Empty, Meter, useSidePad } from '../components/layout';
import { PageTitle, TopBar } from '../components/Masthead';
import { Press } from '../components/Press';
import { SwipeRow, useSwipeRows } from '../components/SwipeRow';
import { Text } from '../components/Text';
import { ThumbBar, useThumbRoom } from '../components/ThumbBar';
import { percentOf, plural } from '../lib/format';
import { forecast } from '../lib/insights';
import { inRows } from '../lib/rows';
import { arrangeShelf, defaultView, filterCount, LENGTHS, orderWords, pickSort, readYears, SORT_NAMES, SORTS, STARS, type ShelfView } from '../lib/shelf';
import { useLib } from '../lib/store';
import { SHELF_NAMES, type Book, type Shelf } from '../lib/types';
import { radius, space, useColors } from '../theme';

type Item = { type: 'head'; name: string; count: number } | { type: 'book'; book: Book };
type Shown = Item | { type: 'row'; members: Extract<Item, { type: 'book' }>[] };
type Look = 'list' | 'covers';

const PER_ROW = 3;
// Remembered while the app is open, so switching tabs keeps the choices.
let lastLook: Look = 'list';
const lastViews: Partial<Record<Shelf, ShelfView>> = {};

const EMPTY: Record<Shelf, [string, string]> = {
  current: ['Nothing in progress', 'Pick something from Want to Read.'],
  want: ['Your list is empty', 'Find the next one in Discover, or add a book you have.'],
  read: ['No finished books yet', 'They will line up here. A Goodreads import in Settings brings in the ones you have already read.'],
};

/** Sorted by author or series, the list gets a heading wherever the name changes. */
function withHeads(list: Book[], view: ShelfView): Item[] {
  if (view.sort !== 'author' && view.sort !== 'series') return list.map((book) => ({ type: 'book', book }));
  const key = (b: Book) => (view.sort === 'author' ? b.author || 'Unknown author' : b.series?.name || 'Not in a series');
  const out: Item[] = [];
  let head: Extract<Item, { type: 'head' }> | null = null;
  for (const book of list) {
    if (!head || head.name !== key(book)) {
      head = { type: 'head', name: key(book), count: 0 };
      out.push(head);
    }
    head.count++;
    out.push({ type: 'book', book });
  }
  return out;
}

export default function Books() {
  const lib = useLib();
  const router = useRouter();
  const c = useColors();
  const room = useThumbRoom();
  const [shelf, setShelf] = useState<Shelf>('current');
  const [views, setViews] = useState<Partial<Record<Shelf, ShelfView>>>(lastViews);
  const [options, setOptions] = useState(false);
  // Which setting's choices are open in the sort and filter panel; one at a time.
  const [menu, setMenu] = useState<'sort' | 'year' | 'stars' | 'length' | null>(null);
  const toggleMenu = (m: NonNullable<typeof menu>) => setMenu(menu === m ? null : m);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const stopSearch = () => {
    setQuery('');
    setSearching(false);
  };
  const [look, setLookState] = useState<Look>(lastLook);
  const setLook = (l: Look) => {
    lastLook = l;
    setLookState(l);
  };
  const view = views[shelf] ?? defaultView(shelf);
  const setView = (v: ShelfView) => {
    lastViews[shelf] = v;
    setViews({ ...lastViews });
  };
  const { width: screen } = useWindowDimensions();
  const side = useSidePad();
  const coverWidth = Math.floor((Math.min(screen, COLUMN) - space.side * 2 - space.md * (PER_ROW - 1)) / PER_ROW);

  const onShelf = useMemo(() => lib.books.filter((b) => b.shelf === shelf), [lib.books, shelf]);
  const arranged = useMemo(() => arrangeShelf(onShelf, view, lib.sessions), [onShelf, view, lib.sessions]);
  const needle = query.trim().toLowerCase();
  const shown = needle ? arranged.filter((b) => `${b.title} ${b.author} ${b.series?.name ?? ''}`.toLowerCase().includes(needle)) : arranged;
  const listed = withHeads(shown, view);
  const items: Shown[] = look === 'covers' ? inRows(listed, (i): i is Extract<Item, { type: 'book' }> => i.type === 'book', PER_ROW) : listed;
  // One row at a time is swiped open. While one is, a tap on another only closes it, as in Mail.
  const rows = useSwipeRows();
  const open = useCallback((id: string) => { if (!rows.close()) router.push(`/book/${id}`); }, [router, rows]);
  const edit = useCallback((id: string) => router.push(`/edit-book/${id}`), [router]);
  useFocusEffect(useCallback(() => () => { rows.close(); }, [rows]));
  const count = (s: Shelf) => lib.books.filter((b) => b.shelf === s).length;
  const filters = filterCount(view);
  // A short shelf fits on the screen; search is offered once it doesn't.
  const searchable = onShelf.length > 6;
  const years = shelf === 'read' ? readYears(onShelf) : [];
  const clearFilters = () => setView({ ...view, year: '', length: 'any', stars: 'any' });


  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar />
      <FlashList
        data={items}
        keyExtractor={(i) => (i.type === 'head' ? `h:${i.name}` : i.type === 'row' ? `r:${i.members[0].book.id}` : i.book.id)}
        getItemType={(i) => i.type}
        contentInsetAdjustmentBehavior="never"
        // Re-sorting should leave the list where it is, not chase the first visible book.
        maintainVisibleContentPosition={{ disabled: true }}
        keyboardShouldPersistTaps="handled"
        onScrollBeginDrag={() => rows.close()}
        contentContainerStyle={{ paddingHorizontal: side, paddingTop: space.xl, paddingBottom: space.xl + room }}
        extraData={lib.sessions}
        ListHeaderComponent={
          <View style={{ gap: space.md, paddingBottom: space.sm }}>
            <PageTitle label={SHELF_NAMES[shelf]} title="Books" />
            {/* Search sits in the same row as Sort, Filter and the grid switch: a magnifier button that
                turns the row into a search box, and back with Cancel. */}
            {searching ? (
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                <SearchBox label="Search this shelf" value={query} onChangeText={setQuery} autoFocus style={{ flex: 1 }} />
                <Button kind="text" title="Cancel" accessibilityLabel="Stop searching" onPress={stopSearch} />
              </View>
            ) : onShelf.length ? (
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                {/* One full-width button for sorting and filtering together (round 1), opening the panel below. */}
                <Press
                  accessibilityLabel={`Sort and filter. Sorted by ${SORT_NAMES[view.sort]}, ${orderWords(view.sort, view.order)}${filters ? `, ${plural(filters, 'filter')} on` : ''}`}
                  accessibilityState={{ expanded: options }}
                  onPress={() => setOptions(!options)}
                  style={[styles.sortButton, { backgroundColor: c.surface, borderColor: options || filters ? c.accent : c.line }]}
                >
                  <Icon name={view.order === 'asc' ? 'up' : 'down'} size={14} color={c.accent} weight="semibold" />
                  <View style={{ flex: 1 }}>
                    <Text variant="label" color="ink" numberOfLines={1}>
                      {SORT_NAMES[view.sort]}
                    </Text>
                    <Text variant="caption" numberOfLines={1}>
                      {orderWords(view.sort, view.order)}
                      {filters ? `, ${plural(filters, 'filter')}` : ''}
                    </Text>
                  </View>
                  <Icon name={options ? 'up' : 'down'} size={12} color={c.dim} />
                </Press>
                {searchable ? <IconButton icon="search" label="Search this shelf" filled onPress={() => setSearching(true)} /> : null}
                <IconButton icon={look === 'list' ? 'grid' : 'list'} label={look === 'list' ? 'Show covers' : 'Show as a list'} filled onPress={() => setLook(look === 'list' ? 'covers' : 'list')} />
              </View>
            ) : null}
            {options && onShelf.length && !searching ? (
              <Animated.View entering={entrance(FadeIn.duration(180).reduceMotion(ReduceMotion.System))} exiting={FadeOut.duration(120).reduceMotion(ReduceMotion.System)} style={[styles.panel, { backgroundColor: c.surface }]}>
                {/* Letterboxd's shape: one row per setting with its current value; tap it for the choices. */}
                <View>
                  <MenuRow first label="Sort by" value={`${SORT_NAMES[view.sort]}, ${orderWords(view.sort, view.order).toLowerCase()}`} open={menu === 'sort'} onPress={() => toggleMenu('sort')} />
                  {menu === 'sort' ? <OptionList options={SORTS[shelf].map((k) => [k, SORT_NAMES[k]])} value={view.sort} onChange={(k) => setView(pickSort(view, k))} note={() => `${orderWords(view.sort, view.order)}. Tap again to reverse.`} /> : null}
                  {years.length ? (
                    <>
                      <MenuRow label="Year read" value={view.year || 'All years'} open={menu === 'year'} onPress={() => toggleMenu('year')} />
                      {menu === 'year' ? <OptionList options={[['', 'All years'], ...years.map((y) => [y, y] as [string, string])]} value={view.year} onChange={(year) => setView({ ...view, year })} /> : null}
                    </>
                  ) : null}
                  {shelf === 'read' ? (
                    <>
                      <MenuRow label="My rating" value={STARS.find(([k]) => k === view.stars)![1]} open={menu === 'stars'} onPress={() => toggleMenu('stars')} />
                      {menu === 'stars' ? <OptionList options={STARS} value={view.stars} onChange={(stars) => setView({ ...view, stars })} /> : null}
                    </>
                  ) : null}
                  <MenuRow label="Length" value={LENGTHS.find(([k]) => k === view.length)![1]} open={menu === 'length'} onPress={() => toggleMenu('length')} />
                  {menu === 'length' ? <OptionList options={LENGTHS} value={view.length} onChange={(length) => setView({ ...view, length })} /> : null}
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text variant="caption">{shown.length === onShelf.length ? plural(onShelf.length, 'book') : `${shown.length} of ${plural(onShelf.length, 'book')}`}</Text>
                  {filters || view.sort !== defaultView(shelf).sort ? <Button kind="text" title="Reset" onPress={() => setView(defaultView(shelf))} /> : null}
                </View>
              </Animated.View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          needle || filters ? (
            <Empty title="No match on this shelf" body={filters ? 'Clear a filter to see more.' : undefined}>
              {filters ? <Button title="Clear filters" onPress={clearFilters} /> : null}
            </Empty>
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
            // Covers only, like books face-out on a shelf. The title is read out and shown on the book page.
            <View style={{ flexDirection: 'row', gap: space.md, paddingTop: space.md }}>
              {item.members.map(({ book: b }) => (
                <BookHold key={b.id} book={b} style={{ width: coverWidth }}>
                  {(hold) => (
                    <Press onPress={() => open(b.id)} {...hold} scale={1} accessibilityHint="Hold for more actions" accessibilityLabel={`${b.title}${b.author ? `, ${b.author}` : ''}${b.shelf === 'current' && b.total_pages ? `, ${percentOf(b.current_page, b.total_pages)}% read` : ''}${b.rating ? `, rated ${b.rating} stars` : ''}`} style={{ width: coverWidth, gap: 6, justifyContent: 'flex-start' }}>
                      <Cover book={b} width={coverWidth} />
                      {b.shelf === 'current' && b.total_pages ? <Meter value={b.current_page} max={b.total_pages} label={`${b.title} progress`} /> : null}
                    </Press>
                  )}
                </BookHold>
              ))}
            </View>
          ) : (
            <SwipeRow book={item.book} rows={rows} bleed={Math.min(side, space.side)} onEdit={edit}>
              {(guard) => <BookHold book={item.book} liftY={-space.xs}>{(hold) => <BookRow book={item.book} secondsLeft={item.book.shelf === 'current' ? forecast(lib, item.book)?.seconds : null} onPress={guard.press(open)} hold={guard.hold(hold)} />}</BookHold>}
            </SwipeRow>
          )
        }
      />
      <ThumbBar action={{ icon: 'plus', label: 'Add a book', onPress: () => router.push('/add') }}>
        <SegmentsShelf shelf={shelf} count={count} onChange={(s) => { rows.close(); setShelf(s); stopSearch(); setOptions(false); setMenu(null); }} />
      </ThumbBar>
    </View>
  );
}

function SegmentsShelf({ shelf, count, onChange }: { shelf: Shelf; count: (s: Shelf) => number; onChange: (s: Shelf) => void }) {
  return <Segments label="Shelf" options={(['current', 'want', 'read'] as Shelf[]).map((s) => [s, `${s === 'want' ? 'Want' : SHELF_NAMES[s]} ${count(s)}`])} value={shelf} onChange={onChange} />;
}

const styles = StyleSheet.create({
  sortButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.control, borderWidth: 1 },
  panel: { borderRadius: radius.panel, paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.sm, overflow: 'hidden' },
});
