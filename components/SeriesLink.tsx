// A series line ("Harry Potter #1") that opens the series page. Shown the same way everywhere a
// book's series appears: the book page, a shelf row, a Discover row and the Discover book sheet.
import { useRouter } from 'expo-router';
import { space, useColors } from '../theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

type Variant = 'label' | 'caption';

/**
 * `inline` sits inside another line of text (after the author on a shelf row), so the words stay
 * text and only the tap is added. `before` runs first, for a sheet that must close before the page opens;
 * if it returns false the page does not open (the tap was the end of a swipe on Books).
 */
export function SeriesLink({ name, text, variant = 'label', inline, before }: { name: string; text: string; variant?: Variant; inline?: boolean; before?: () => void | boolean }) {
  const router = useRouter();
  const c = useColors();
  const open = () => {
    if (before?.() === false) return;
    router.push({ pathname: '/series', params: { name } });
  };
  if (inline) {
    return (
      <Text variant={variant} color="accent" accessibilityRole="link" accessibilityLabel={`${text}. See the series`} onPress={open}>
        {`  ${text}`}
      </Text>
    );
  }
  return (
    <Press
      onPress={open}
      accessibilityRole="link"
      accessibilityLabel={`${text}. See the series`}
      hitSlop={{ top: 4, bottom: 8, left: 8, right: 8 }}
      style={{ minHeight: 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', zIndex: 1 }}
    >
      <Text variant={variant} color="accent" numberOfLines={1} style={{ flexShrink: 1 }}>
        {text}
      </Text>
      <Icon name="chevron" size={11} color={c.accent} />
    </Press>
  );
}

