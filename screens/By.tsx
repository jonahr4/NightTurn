// An author's books, or a subject's, opened from a book: a page of its own with a back arrow to that book.
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Segments } from '../components/controls';
import { FoundList } from '../components/FoundList';
import { Text } from '../components/Text';
import { browse, type Sort } from '../lib/discover';
import { catalog } from '../lib/library';
import { useStore } from '../lib/store';
import { space, useColors } from '../theme';

export default function By() {
  const { author, subject, name } = useLocalSearchParams<{ author?: string; subject?: string; name?: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [sort, setSort] = useState<Sort>('popular');
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FoundList
        id={`${author ?? ''}:${subject ?? ''}:${sort}`}
        load={(page) => browse(catalog, useStore.getState().lib, { ...(author ? { author } : { subject }), sort, page })}
        underHeader
        top={space.md}
        bottom={insets.bottom + space.xxxl}
        head={
          <>
            <Text variant="title" accessibilityRole="header">
              {author ? `By ${name || 'this author'}` : subject}
            </Text>
            <Segments label="Sort" options={[['popular', 'Most read'], ['rated', 'Top rated'], ['new', 'Newest']]} value={sort} onChange={setSort} />
          </>
        }
      />
    </View>
  );
}
