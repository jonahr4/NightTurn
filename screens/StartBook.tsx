// Change the book on Start reading: your unfinished books by their covers, in a sheet over the form.
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '../components/controls';
import { CoverChoice } from '../components/CoverChoice';
import { Icon } from '../components/Icon';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { useClose } from '../hooks';
import { pickerCoverBox } from '../lib/coverSize';
import { haptic } from '../lib/haptics';
import { pickerColumns, startChoices } from '../lib/start';
import { useLib } from '../lib/store';
import type { Book } from '../lib/types';
import { space, useColors } from '../theme';

export default function StartBook() {
  const c = useColors();
  const lib = useLib();
  const router = useRouter();
  const close = useClose();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { book: value } = useLocalSearchParams<{ book?: string }>();
  const columns = pickerColumns(width, pickerCoverBox().width);

  const choose = (b: Book) => {
    if (b.id === value) return close();
    haptic.select();
    // Back to the form already underneath, now for this book.
    router.dismissTo({ pathname: '/start', params: { book: b.id } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.surface }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.side, paddingTop: space.xl, paddingBottom: space.md }}>
        <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>
          Which book?
        </Text>
        <IconButton icon="close" label="Close" filled onPress={close} />
      </View>
      {/* A list, not a plain scroll view: only the covers in view are drawn, so a long shelf opens as smoothly as a short one. */}
      <FlatList
        key={columns}
        style={{ flex: 1 }}
        data={startChoices(lib.books, value)}
        keyExtractor={(b) => b.id}
        numColumns={columns}
        initialNumToRender={columns * 4}
        contentContainerStyle={{ paddingHorizontal: space.side, paddingBottom: insets.bottom + space.xl, rowGap: space.lg }}
        renderItem={({ item: b }) => {
          const now = b.id === value;
          return (
            <View style={{ width: `${100 / columns}%`, alignItems: 'center' }}>
              <Press
                onPress={() => choose(b)}
                accessibilityLabel={`${b.title}${b.author ? ` by ${b.author}` : ''}${now ? ', current choice' : ''}`}
                style={{ width: pickerCoverBox().width, gap: space.xs, alignItems: 'center', justifyContent: 'flex-start' }}
              >
                <CoverChoice book={b} current={now} />
                <View style={{ flexDirection: 'row', gap: space.xs }}>
                  {now ? <Icon name="check" size={13} color={c.accent} weight="semibold" /> : null}
                  <Text variant="caption" numberOfLines={2} color={now ? 'ink' : 'dim'} style={{ flexShrink: 1, textAlign: 'center' }}>
                    {b.title}
                  </Text>
                </View>
              </Press>
            </View>
          );
        }}
      />
    </View>
  );
}
