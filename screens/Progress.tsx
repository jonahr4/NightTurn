import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Segments } from '../components/controls';
import { PageTitle, TopBar } from '../components/Masthead';
import { Screen } from '../components/layout';
import { ThumbBar, useThumbRoom } from '../components/ThumbBar';
import { useToday } from '../hooks';
import { space, useColors } from '../theme';
import { BooksView } from './progress/BooksView';
import { Habit } from './progress/Habit';
import { Speed } from './progress/Speed';

export type ProgressView = 'habit' | 'speed' | 'books';
const NAMES: Record<ProgressView, string> = { habit: 'Habit', speed: 'Speed', books: 'Books' };

export default function Progress() {
  const params = useLocalSearchParams<{ view?: ProgressView }>();
  const router = useRouter();
  const c = useColors();
  const today = useToday();
  const room = useThumbRoom();
  const [view, setView] = useState<ProgressView>('habit');

  useEffect(() => {
    if (!params.view) return;
    setView(params.view);
    router.setParams({ view: undefined });
  }, [params.view, router]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TopBar />
      <Screen key={view} contentInsetAdjustmentBehavior="never" contentContainerStyle={[{ paddingTop: space.xl }, room ? { paddingBottom: room + space.xl } : null]}>
        <PageTitle label={NAMES[view]} title="Progress" />
        {view === 'habit' ? <Habit today={today} /> : view === 'speed' ? <Speed today={today} /> : <BooksView today={today} />}
      </Screen>
      <ThumbBar>
        <Segments label="Progress view" options={[['habit', 'Habit'], ['speed', 'Speed'], ['books', 'Books']]} value={view} onChange={setView} />
      </ThumbBar>
    </View>
  );
}
