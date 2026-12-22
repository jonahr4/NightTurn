import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { coverSource } from '../lib/covers';
import { coverHeight } from '../lib/coverSize';
import { isGooglePlaceholder } from '../lib/google';
import { cloth, clothInk, radius, serif } from '../theme';
import { Text } from './Text';

const SIZES = { s: [40, 60], m: [52, 78], l: [92, 138], xl: [128, 192] } as const;

/**
 * A book's cover, or a plain clothbound stand-in with its title. A cover that fails to load, or turns out to be
 * Google's "image not available" picture, shows the stand-in and tells onMissing.
 */
export function Cover({ book, size = 'm', width: w, onMissing }: { book: { title: string; cover: string }; size?: keyof typeof SIZES; width?: number; onMissing?: () => void }) {
  const [width, height] = w ? [w, coverHeight(w)] : SIZES[size];
  const [missing, setMissing] = useState('');
  const source = missing === book.cover ? null : coverSource(book.cover);
  const lost = () => {
    setMissing(book.cover);
    onMissing?.();
  };
  const color = cloth[book.title.length % cloth.length];
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ width, height, borderRadius: radius.cover, backgroundColor: color, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}
    >
      <View style={{ position: 'absolute', inset: 0, padding: 4, justifyContent: 'center' }}>
        <Text allowFontScaling={false} numberOfLines={4} style={{ color: clothInk, fontFamily: serif, fontSize: width > 60 ? 13 : 8, lineHeight: width > 60 ? 16 : 10, textAlign: 'center' }}>
          {book.title}
        </Text>
      </View>
      {source ? (
        <Image
          source={source}
          style={{ width, height }}
          contentFit="cover"
          transition={120}
          recyclingKey={book.cover}
          onError={lost}
          onLoad={book.cover.startsWith('gb:') ? (e) => isGooglePlaceholder(e.source.width, e.source.height) && lost() : undefined}
        />
      ) : null}
    </View>
  );
}
