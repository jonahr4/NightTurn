import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform } from 'react-native';

/** iOS 26 and later: bars float over the page on liquid glass, like the tab bar. */
export const GLASS = Platform.OS === 'ios' && isLiquidGlassAvailable();
