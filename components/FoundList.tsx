// Books from Open Library as a list, a page at a time: search results on Discover, and an author's or a
// subject's books on their own page (screens/By).
import { FlashList } from '@shopify/flash-list';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useAsync } from '../hooks/useAsync';
import { remember } from '../lib/cards';
import type { Shown } from '../lib/discover';
import { useLib } from '../lib/store';
import { space } from '../theme';
import { Button } from './controls';
import { FoundRow } from './FoundRow';
import { Empty, useSidePad } from './layout';
import { Loading, Problem } from './states';

/** `id` names the list: a new one starts again from page 1. `head` scrolls away above the books. */
export function FoundList({ id, load, head, top, bottom, underHeader }: { id: string; load: (page: number) => Promise<Shown[]>; head: ReactNode; top: number; bottom: number; underHeader?: boolean }) {
  const lib = useLib();
  const side = useSidePad();
  const [page, setPage] = useState(1);
  const [extra, setExtra] = useState<Shown[]>([]);
  const [moreState, setMoreState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const result = useAsync(async () => remember(await load(1)), id);

  useEffect(() => {
    setPage(1);
    setExtra([]);
    setMoreState('idle');
  }, [id]);

  const list: Shown[] = [];
  const seen = new Set<string>();
  for (const card of [...(result.data ?? []), ...extra]) {
    if (seen.has(card.work)) continue;
    seen.add(card.work);
    list.push(card);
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
  const settled = !result.loading && !result.error;
  const canMore = page < 8 && (result.data?.length ?? 0) >= 8;

  return (
    <FlashList
      data={settled ? list : []}
      keyExtractor={(card, n) => `${card.work}:${n}`}
      contentInsetAdjustmentBehavior={underHeader ? 'automatic' : 'never'}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingHorizontal: side, paddingTop: top, paddingBottom: bottom }}
      extraData={lib}
      ListHeaderComponent={
        <View style={{ gap: space.md, paddingBottom: space.sm }}>
          {head}
          {result.loading ? <Loading label="Asking Open Library" /> : null}
          {result.error ? <Problem message={`${result.error} Everything else in the app works offline.`} onRetry={result.reload} /> : null}
        </View>
      }
      renderItem={({ item }) => <FoundRow card={item} />}
      ListEmptyComponent={settled ? <Empty title="Nothing found" body="Try fewer words, the author's name, or an ISBN." /> : null}
      ListFooterComponent={
        canMore && settled ? (
          <View style={{ paddingTop: space.lg }}>
            <Button title={moreState === 'busy' ? 'Loading' : moreState === 'failed' ? 'That did not load. Try again' : 'Show more'} disabled={moreState === 'busy'} onPress={more} />
          </View>
        ) : null
      }
    />
  );
}
