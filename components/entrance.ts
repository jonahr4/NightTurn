import { Platform } from 'react-native';

/**
 * An entrance animation for a view's `entering`, on every platform but Android. There Reanimated
 * sometimes never runs it, which leaves the view at zero opacity: its space is kept, but it is out
 * of sight and out of the accessibility tree (seen on the end-to-end emulator, on the badge sheet
 * and in the Books sort and filter panel). On Android the view simply appears.
 */
export const entrance = <T>(animation: T): T | undefined => (Platform.OS === 'android' ? undefined : animation);
