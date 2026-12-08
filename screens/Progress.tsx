import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { Segments } from '../components/controls';
import { Screen } from '../components/layout';
import { ThumbBar } from '../components/ThumbBar';
import { useToday } from '../hooks';
import { useColors } from '../theme';
import { BooksView } from './progress/BooksView';
import { Habit } from './progress/Habit';
import { Speed } from './progress/Speed';

export type View_ = 'habit' | 'speed' | 'books';

export default function Progress() {
  const params = useLocalSearchParams<{ view?: View_ }>();
  const router = useRouter();
  const c = useColors();
  const today = useToday();
  const [view, setView] = useState<View_>('habit');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (!params.view) return;
    setView(params.view);
    router.setParams({ view: undefined });
  }, [params.view, router]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Screen key={view} ref={scroll}>
        {view === 'habit' ? <Habit today={today} /> : view === 'speed' ? <Speed today={today} /> : <BooksView today={today} />}
      </Screen>
      <ThumbBar>
        <Segments label="Progress view" options={[['habit', 'Habit'], ['speed', 'Speed'], ['books', 'Books']]} value={view} onChange={setView} />
      </ThumbBar>
    </View>
  );
}
