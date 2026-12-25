import { Image } from 'expo-image';
import { createContext, useContext, useState } from 'react';
import { View } from 'react-native';
import { coverKey } from '../lib/defaultCovers';
import { coverSource } from '../lib/covers';
import { coverHeight } from '../lib/coverSize';
import { isGoogleCover, isGooglePlaceholder } from '../lib/google';
import { useDefaultCover } from '../lib/library';
import { cloth, clothInk, radius, serif } from '../theme';
import { Text } from './Text';

const SIZES = { s: [40, 60], m: [52, 78], l: [92, 138], xl: [128, 192] } as const;

/** Covers inside draw at once instead of fading in: for a copy of something already on screen, where a fade reads as a blink. */
export const StillCovers = createContext(false);

/**
 * What a cover is drawn from. A book (on a shelf, or found in the catalogue) names its author: it shows the book's
 * default cover unless the reader chose one (meta.cover_chosen) or it stands for one exact printing (`fixed`); then
 * `cover` itself. Without an author, `cover` is drawn as it is (an edition in a list, a cover in the picker).
 * `cover` and `fallback` also stand in when the default turns out to be none.
 */
export type CoverBook = { title: string; cover: string; fallback?: string; author?: string; work?: string; fixed?: boolean; meta?: { work?: string; cover_chosen?: boolean } };

/** The pictures to try, best first. While the default is still being looked up, the book's own picture stands in. */
export function coverPlan(book: CoverBook, def: { ready: boolean; cover: string } | null): string[] {
  const own = [book.cover, book.fallback || ''];
  return def?.ready ? [def.cover, ...own] : own;
}

export const followsDefault = (book: CoverBook) => book.author !== undefined && !book.fixed && !book.meta?.cover_chosen;

/**
 * A book's cover, or a plain clothbound stand-in with its title. A cover that fails to load, or turns out to be
 * Google's "image not available" picture, gives way to the next one; with none left, the stand-in shows and
 * onMissing is told. The first time a book's default is looked up, its own picture shows until the default arrives.
 */
export function Cover({ book, size = 'm', width: w, onMissing }: { book: CoverBook; size?: keyof typeof SIZES; width?: number; onMissing?: () => void }) {
  const [width, height] = w ? [w, coverHeight(w)] : SIZES[size];
  const [missing, setMissing] = useState<string[]>([]);
  const still = useContext(StillCovers);
  const ask = followsDefault(book) ? { key: coverKey({ work: book.work ?? book.meta?.work, title: book.title, author: book.author }), title: book.title, author: book.author ?? '' } : null;
  const def = useDefaultCover(ask);
  const plan = coverPlan(book, ask ? def : null);
  const tries = plan.filter((x, i) => x && plan.indexOf(x) === i);
  const current = tries.find((x) => !missing.includes(x)) || '';
  // Open Library's medium images are 180 wide: blurry on a big cover, so those ask for the large one.
  const source = current ? coverSource(current, width > 60) : null;
  const lost = () => {
    setMissing((m) => [...m, current]);
    if (current === tries[tries.length - 1]) onMissing?.();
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
          transition={still ? 0 : 120}
          recyclingKey={current}
          onError={lost}
          onLoad={isGoogleCover(current) ? (e) => isGooglePlaceholder(e.source.width, e.source.height) && lost() : undefined}
        />
      ) : null}
    </View>
  );
}
