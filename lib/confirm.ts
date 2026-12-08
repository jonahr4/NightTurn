// System alerts are for destructive confirmations only.
import { Alert, Platform } from 'react-native';
import { haptic } from './haptics';

export function confirmDestructive(title: string, message: string, action: string, onConfirm: () => void, cancel = 'Keep it') {
  haptic.warn();
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: cancel, style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
