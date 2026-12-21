// What the app shows instead of a blank screen when something throws while drawing. It uses the
// tokens directly, not the store or theme hooks, since either may be what broke.
import type { ErrorBoundaryProps } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SUPPORT_EMAIL } from '../lib/site';
import { palettes, radius, serif, space, TARGET } from '../theme/tokens';

const c = palettes.night;

export default function Crash({ error, retry }: ErrorBoundaryProps) {
  const detail = String(error?.message || error || 'Unknown error').slice(0, 300);
  const report = () =>
    Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('NightTurn hit a problem')}&body=${encodeURIComponent(`What I was doing:\n\n\nError: ${detail}`)}`).catch(() => {});

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.lg }}>
      <Text style={{ color: c.accent, fontSize: 40, lineHeight: 44, textAlign: 'center' }} accessibilityElementsHidden importantForAccessibility="no">
        *
      </Text>
      <Text accessibilityRole="header" style={{ color: c.ink, fontFamily: serif, fontSize: 28, lineHeight: 34, fontWeight: '500', textAlign: 'center' }}>
        Something went wrong
      </Text>
      <Text style={{ color: c.dim, fontSize: 16, lineHeight: 23, textAlign: 'center' }}>
        This screen hit a problem it could not draw past. Your library is saved and nothing has been deleted. A running timer is kept too.
      </Text>
      <View style={{ gap: space.sm, marginTop: space.md }}>
        <Pressable accessibilityRole="button" onPress={retry} style={({ pressed }) => ({ minHeight: TARGET + 8, borderRadius: radius.action, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
          <Text style={{ color: c.onAccent, fontSize: 17, fontWeight: '600' }}>Try again</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityHint="Opens an email to support with the error filled in" onPress={report} style={({ pressed }) => ({ minHeight: TARGET, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ color: c.ink, fontSize: 16 }}>Tell support what happened</Text>
        </Pressable>
      </View>
      <Text selectable style={{ color: c.dim, fontSize: 12, lineHeight: 17, textAlign: 'center', opacity: 0.7 }}>
        {detail}
      </Text>
    </ScrollView>
  );
}
