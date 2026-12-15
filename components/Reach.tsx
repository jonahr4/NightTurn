// A milestone within reach: what it is, how much is left, and how far along you are since the last one.
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import type { Milestone } from '../lib/insights';
import { useLib } from '../lib/store';
import { radius, space, useColors } from '../theme';
import { Cover } from './Cover';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const ICON: Record<Milestone['kind'], IconName> = { book: 'asterisk', pages: 'asterisk', hours: 'timer', streak: 'star' };

export function Reach({ m }: { m: Milestone }) {
  const c = useColors();
  const router = useRouter();
  const book = useLib().books.find((b) => b.id === m.bookId);
  const span = m.to - m.from;
  const pct = span > 0 ? Math.max(0, Math.min(100, ((m.at - m.from) / span) * 100)) : 0;
  const body = (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', backgroundColor: c.raised, borderRadius: radius.control, padding: space.md }}>
      {book ? (
        <Cover book={book} size="s" />
      ) : (
        <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line }}>
          <Icon name={ICON[m.kind]} size={16} color={c.accent} />
        </View>
      )}
      <View style={{ flex: 1, gap: 6 }}>
        <Text variant="caption" numberOfLines={1}>{m.goal}</Text>
        <Text variant="heading">{m.need} to go</Text>
        <Text variant="caption" numberOfLines={1}>{m.of}</Text>
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`${m.goal}. ${m.of}: ${Math.round(pct)}% of the way from the last mark`} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }} style={{ height: 4, borderRadius: 2, backgroundColor: c.bg, overflow: 'hidden' }}>
          <View style={{ width: `${pct}%`, height: 4, backgroundColor: c.accent }} />
        </View>
      </View>
      {book ? <Icon name="chevron" size={14} color={c.dim} /> : null}
    </View>
  );
  return book ? (
    <Pressable accessibilityRole="button" accessibilityHint="Opens the book" onPress={() => router.push(`/book/${book.id}`)}>
      {body}
    </Pressable>
  ) : (
    body
  );
}
