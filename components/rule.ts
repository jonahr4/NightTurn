import type { ViewStyle } from 'react-native';
import { space, type Colors } from '../theme';

/**
 * The accent line down the left of one item in a list, so each note, quote or session reads as its
 * own block. Put it inside the row's padding: the gap between two rows is what breaks the line.
 */
export const leftRule = (c: Colors): ViewStyle => ({ borderLeftWidth: 2, borderColor: c.accent, paddingLeft: space.md });
