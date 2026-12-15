import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { space, TARGET } from '../theme';
import { IconButton } from './controls';
import { Wordmark } from './Mark';
import { Text } from './Text';

/** The top of every tab: the wordmark and Settings, then a small label over the big serif title. */
export function Masthead({ label, title, extra }: { label: string; title: string; extra?: ReactNode }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.xl }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: TARGET }}>
        <Wordmark />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {extra}
          <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
        </View>
      </View>
      <View>
        <Text variant="label">{label}</Text>
        <Text variant="display" accessibilityRole="header">
          {title}
        </Text>
      </View>
    </View>
  );
}
