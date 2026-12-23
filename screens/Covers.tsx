// Change a book's cover to one of its official published covers. Never an upload.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { CoverChoice } from '../components/CoverChoice';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/layout';
import { Press } from '../components/Press';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { useAsync } from '../hooks/useAsync';
import { haptic } from '../lib/haptics';
import { coverKey } from '../lib/defaultCovers';
import { catalog, useDefaultCover, useDefaultCoverAgain, useOfficialCover } from '../lib/library';
import { useBook } from '../lib/store';
import type { Book } from '../lib/types';
import { space, useColors } from '../theme';

export default function Covers() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const book = useBook(id);
  return book ? <Picker book={book} /> : <Sheet title="That book is gone" />;
}

function Picker({ book }: { book: Book }) {
  const c = useColors();
  const close = useClose();
  const router = useRouter();
  const work = book.meta?.work;
  const covers = useAsync(work ? () => catalog.covers(work, { title: book.title, author: book.author ?? '' }) : null, work ?? '');
  // Covers that turn out not to exist when they load (a dead link, Google's stand-in) leave the grid.
  const [gone, setGone] = useState<string[]>([]);
  // The default every screen shows for this book until a cover is chosen. '' when no store has one: then the book's
  // own picture is its default.
  const def = useDefaultCover({ key: coverKey({ work, title: book.title, author: book.author }), title: book.title, author: book.author });
  const chosen = !!book.meta?.cover_chosen;
  const fallback = def.ready ? def.cover || (chosen ? '' : book.cover) : '';
  const now = chosen ? book.cover : fallback;
  const list = covers.data ?? [];
  const all = fallback && !list.some((o) => o.cover === fallback) ? [{ cover: fallback, label: '' }, ...list] : list;
  const shown = all.filter((o) => !gone.includes(o.cover));

  return (
    <Sheet title="Change cover" subtitle={book.title}>
      {!work ? (
        <>
          <Text color="dim">This book isn't matched to a catalogue entry yet, so there are no official covers to show.</Text>
          <Button title="Find cover and details" onPress={() => router.replace(`/edition/${book.id}`)} />
        </>
      ) : covers.loading ? (
        <Loading label="Looking up covers" />
      ) : covers.error ? (
        <Problem message={covers.error} onRetry={covers.reload} />
      ) : !shown.length ? (
        <Text color="dim">Apple Books, Google Books and Open Library list no covers for this book.</Text>
      ) : (
        <>
          <Text color="dim">Published covers of this book, from Apple Books, Google Books and Open Library. The default is the one every screen shows unless you choose another. Choosing changes only the cover, not your pages or progress.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {shown.map((o) => {
              const current = o.cover === now;
              const isDefault = o.cover === fallback;
              return (
                <Press
                  key={o.cover}
                  onPress={() => {
                    if (isDefault) useDefaultCoverAgain(book.id);
                    else useOfficialCover(book.id, o.cover);
                    haptic.tap();
                    close();
                  }}
                  accessibilityLabel={`${current ? 'Current cover' : 'Cover'}${isDefault ? ', the default' : o.label ? `: ${o.label}` : ''}`}
                  style={{ width: 100, gap: space.xs, alignItems: 'center', justifyContent: 'flex-start', minHeight: 0, minWidth: 0 }}
                >
                  <CoverChoice book={{ title: book.title, cover: o.cover }} current={current} onMissing={() => setGone((g) => [...g, o.cover])} />
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    {current ? <Icon name="check" size={12} color={c.accent} /> : null}
                    <Text variant="caption" numberOfLines={2} style={{ textAlign: 'center' }}>
                      {isDefault ? (current ? 'Default' : 'Use the default') : current ? 'Current' : o.label}
                    </Text>
                  </View>
                </Press>
              );
            })}
          </View>
        </>
      )}
    </Sheet>
  );
}
