import { View } from 'react-native';
import { PICKER_COVER_WIDTH, PICKER_OUTLINE, PICKER_PAD } from '../lib/coverSize';
import { radius, useColors } from '../theme';
import { Cover } from './Cover';

/** A cover in a picker grid: same size for every cell, with the current one outlined (outline space is always reserved). */
export function CoverChoice({ book, current, onMissing }: { book: { title: string; cover: string }; current: boolean; onMissing?: () => void }) {
  const c = useColors();
  return (
    <View style={{ borderRadius: radius.cover, borderWidth: PICKER_OUTLINE, borderColor: current ? c.accent : 'transparent', padding: PICKER_PAD }}>
      <Cover book={book} width={PICKER_COVER_WIDTH} onMissing={onMissing} />
    </View>
  );
}
