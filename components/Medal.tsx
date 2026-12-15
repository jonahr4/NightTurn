// A badge drawn as a medal: an orange rim, a struck inner ring, the kind's mark and its figure.
// Finished-book medals carry the book's cover instead of a figure.
import { View } from 'react-native';
import { badgeFace } from '../lib/badges';
import { useLib } from '../lib/store';
import type { BadgeKind, Earned } from '../lib/trends';
import { useColors } from '../theme';
import { Cover } from './Cover';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const MARK: Record<BadgeKind, IconName> = {
  first: 'sparkles',
  pages: 'pages',
  hours: 'timer',
  streak: 'moon',
  finished: 'seal',
};

export function Medal({ badge, size = 76 }: { badge: Earned; size?: number }) {
  const c = useColors();
  const book = useLib().books.find((b) => b.id === badge.book_id);
  const face = badgeFace(badge);
  const rim = Math.max(2, Math.round(size / 26));
  const inset = Math.round(size * 0.09);
  const scale = size / 76;
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: rim,
        borderColor: c.accent,
        backgroundColor: c.raised,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: c.accent,
        shadowOpacity: 0.35,
        shadowRadius: size / 10,
        shadowOffset: { width: 0, height: 0 },
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: inset,
          left: inset,
          right: inset,
          bottom: inset,
          borderRadius: size,
          borderWidth: 1,
          borderColor: c.accent,
          opacity: 0.35,
        }}
      />
      {badge.kind === 'finished' && book ? (
        <View style={{ alignItems: 'center', gap: 3 * scale }}>
          <Cover book={book} width={Math.round(size * 0.34)} />
          <Icon name="seal" size={Math.round(11 * scale)} color={c.accent} />
        </View>
      ) : (
        <View style={{ alignItems: 'center' }}>
          <Icon name={MARK[badge.kind]} size={Math.round(12 * scale)} color={c.accent} weight="semibold" />
          <Text
            variant="heading"
            maxFontSizeMultiplier={1}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontSize: Math.round(20 * scale),
              lineHeight: Math.round(24 * scale),
              maxWidth: size - inset * 2 - 4,
            }}
          >
            {face.figure}
          </Text>
        </View>
      )}
    </View>
  );
}
