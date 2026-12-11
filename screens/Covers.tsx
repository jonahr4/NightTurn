// Change a book's cover to one of its official published covers. Never an upload.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button } from '../components/controls';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/layout';
import { Press } from '../components/Press';
import { Loading, Problem } from '../components/states';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { useAsync } from '../hooks/useAsync';
import { haptic } from '../lib/haptics';
import { catalog, useOfficialCover } from '../lib/library';
import { useBook } from '../lib/store';
import type { Book } from '../lib/types';
import { radius, space, useColors } from '../theme';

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
  const covers = useAsync(work ? () => catalog.covers(work) : null, work ?? '');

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
      ) : !covers.data?.length ? (
        <Text color="dim">Open Library lists no official covers for this book.</Text>
      ) : (
        <>
          <Text color="dim">Official covers of this book from Open Library. Choosing one changes only the cover, not your pages or progress.</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {covers.data.map((o) => {
              const now = book.cover === `ol:${o.id}`;
              return (
                <Press
                  key={o.id}
                  onPress={() => {
                    useOfficialCover(book.id, o.id);
                    haptic.tap();
                    close();
                  }}
                  accessibilityLabel={`${now ? 'Current cover' : 'Cover'}${o.label ? `: ${o.label}` : ''}`}
                  style={{ width: 96, gap: space.xs, alignItems: 'center', minHeight: 0, minWidth: 0 }}
                >
                  <View style={{ borderRadius: radius.cover, borderWidth: now ? 2 : 0, borderColor: c.accent, padding: now ? 2 : 0 }}>
                    <Cover book={{ title: book.title, cover: `ol:${o.id}` }} width={now ? 88 : 92} />
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    {now ? <Icon name="check" size={12} color={c.accent} /> : null}
                    <Text variant="caption" numberOfLines={2} style={{ textAlign: 'center' }}>
                      {now ? 'Current' : o.label}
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
