import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { IconButton, Segments } from '../components/controls';
import { Screen } from '../components/layout';
import { ThumbBar } from '../components/ThumbBar';
import { useToday } from '../hooks';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { CHROME_SCALE, space, useColors } from '../theme';
import { BooksView } from './progress/BooksView';
import { Habit } from './progress/Habit';
import { Speed } from './progress/Speed';

export type ProgressView = 'habit' | 'speed' | 'books';

export default function Progress() {
  const params = useLocalSearchParams<{ view?: ProgressView }>();
  const router = useRouter();
  const c = useColors();
  const today = useToday();
  const [view, setView] = useState<ProgressView>('habit');

  useEffect(() => {
    if (!params.view) return;
    setView(params.view);
    router.setParams({ view: undefined });
  }, [params.view, router]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <GoalsPill onPress={() => router.push('/goals')} />
              <IconButton icon="gear" label="Settings" color={c.accent} onPress={() => router.push('/settings')} />
            </View>
          ),
        }}
      />
      <Screen key={view}>
        {view === 'habit' ? <Habit today={today} /> : view === 'speed' ? <Speed today={today} /> : <BooksView today={today} />}
      </Screen>
      <ThumbBar>
        <Segments label="Progress view" options={[['habit', 'Habit'], ['speed', 'Speed'], ['books', 'Books']]} value={view} onChange={setView} />
      </ThumbBar>
    </View>
  );
}

/** Goals live one tap away from every Progress view, in a sheet. */
function GoalsPill({ onPress }: { onPress: () => void }) {
  const c = useColors();
  return (
    <Press accessibilityLabel="Goals" onPress={onPress} style={{ alignItems: 'center' }}>
      <View style={{ height: 30, paddingHorizontal: space.md, borderRadius: 15, borderWidth: 1, borderColor: c.accent, justifyContent: 'center' }}>
        <Text variant="label" color="accent" maxFontSizeMultiplier={CHROME_SCALE}>
          Goals
        </Text>
      </View>
    </Press>
  );
}
