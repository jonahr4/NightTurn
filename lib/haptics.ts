// The whole haptic vocabulary (see MOBILE-DESIGN.md). Never on navigation.
import * as H from 'expo-haptics';
import { Platform } from 'react-native';

const safe = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};

export const haptic = {
  lap: () => safe(() => H.impactAsync(H.ImpactFeedbackStyle.Medium)),
  record: () => safe(() => H.notificationAsync(H.NotificationFeedbackType.Success)),
  tap: () => safe(() => H.impactAsync(H.ImpactFeedbackStyle.Light)),
  select: () => safe(() => H.selectionAsync()),
  warn: () => safe(() => H.notificationAsync(H.NotificationFeedbackType.Warning)),
};
