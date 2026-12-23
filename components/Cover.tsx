import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { coverSource } from '../lib/covers';
import { coverHeight } from '../lib/coverSize';
import { isGoogleCover, isGooglePlaceholder } from '../lib/google';
import { cloth, clothInk, radius, serif } from '../theme';
import { Text } from './Text';

const SIZES = { s: [40, 60], m: [52, 78], l: [92, 138], xl: [128, 192] } as const;

/**
 * A book's cover, or a plain clothbound stand-in with its title. A cover that fails to load, or turns out to be
 * Google's "image not available" picture, gives way to the fallback (Open Library's image of the same printing);
 * with neither, the stand-in shows and onMissing is told.
 */
export function Cover({ book, size = 'm', width: w, onMissing }: { book: { title: string; cover: string; fallback?: string }; size?: keyof typeof SIZES; width?: number; onMissing?: () => void }) {
  const [width, height] = w ? [w, coverHeight(w)] : SIZES[size];
  const [missing, setMissing] = useState<string[]>([]);
  const current = [book.cover, book.fallback || ''].find((x) => x && !missing.includes(x)) || '';
  // Open Library's medium images are 180 wide: blurry on a big cover, so those ask for the large one.
  const source = current ? coverSource(current, width > 60) : null;
  const lost = () => {
    setMissing((m) => [...m, current]);
    if (!book.fallback || current === book.fallback) onMissing?.();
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
          recyclingKey={current}
          onError={lost}
          onLoad={isGoogleCover(current) ? (e) => isGooglePlaceholder(e.source.width, e.source.height) && lost() : undefined}
        />
      ) : null}
    </View>
  );
}
