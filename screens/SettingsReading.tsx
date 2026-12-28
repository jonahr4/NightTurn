import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Button, Field, Segments, Toggle } from '../components/controls';
import { readWhole } from '../components/forms';
import { Row, Screen, Section } from '../components/layout';
import { Text } from '../components/Text';
import { useAttempt, useToday } from '../hooks';
import { setBenchmarkOn, setKeepAwake, setLapPages, setLiveActivity, unhideAll } from '../lib/db/write';
import { plural } from '../lib/format';
import { pastGoal } from '../lib/goals';
import { haptic } from '../lib/haptics';
import { act, useLib } from '../lib/store';
import { benchmarkFigures, benchmarkOff } from '../lib/trends';
import { DEFAULT_LAP_PERCENT, lapChoices, LAP_MAX, LAP_MIN } from '../lib/types';

export default function SettingsReading() {
  const lib = useLib();
  const router = useRouter();
  const { goals, lap_pages } = lib.settings;
  const figures = benchmarkFigures(lib);
  const off = benchmarkOff(lib);
  const past = pastGoal(goals, Number(useToday().slice(0, 4)));
  const [custom, setCustom] = useState('');
  const { error, attempt } = useAttempt();
  const setLap = (n: number) => attempt(() => act((db) => setLapPages(db, n)));

  return (
    <Screen>
      <Section title="Laps" note={
          lib.settings.lap_unit === 'percent'
            ? `Your last timer used percent laps, so the next one starts at ${lib.settings.lap_percent ?? DEFAULT_LAP_PERCENT}%. This size is for page laps, and for a book with no page count.`
            : 'The pages per lap a new timer starts with. You can still change it for one sitting from the timer.'
        } first>
        <Segments label="Default pages per lap" options={lapChoices(lap_pages).map((n) => [n, String(n)])} value={lap_pages} onChange={setLap} />
        <Field
          label="Another size"
          value={custom}
          onChangeText={setCustom}
          keyboardType="number-pad"
          placeholder={`${LAP_MIN} to ${LAP_MAX}`}
          trailing={
            <Button
              title="Use"
              disabled={!custom.trim()}
              onPress={() =>
                attempt(() => {
                  act((db) => setLapPages(db, readWhole(custom, 'Pages per lap')));
                  setCustom('');
                  haptic.tap();
                })
              }
            />
          }
        />
        {error ? <Text color="bad">{error}</Text> : null}
      </Section>

      <Section title="Goals">
        <Row onPress={() => router.push('/settings-goals')} label="Reading goals" chevron>
          <Text>Goals</Text>
          <Text variant="caption">
            {goals.books_year || goals.pages_day
              ? [past ? `${past.year} goal was ${plural(past.books, 'book')}` : goals.books_year ? `${goals.books_year} books a year` : '', goals.pages_day ? `${goals.pages_day} pages a night` : ''].filter(Boolean).join(', ')
              : 'None set'}
          </Text>
        </Row>
      </Section>

      <Section title="Benchmark" note="Optional. A past year to read like again, shown on the Progress tab. Switch it off and every comparison with it goes away; your figures are kept.">
        <Toggle label="Compare with a past year" value={!off} onChange={(on) => (on && !lib.settings.benchmark ? router.push('/benchmark') : act((db) => setBenchmarkOn(db, on)))} />
        {!off ? (
          <Row onPress={() => router.push('/benchmark')} label="Benchmark year" chevron>
            <Text>Benchmark</Text>
            <Text variant="caption">{figures.books ? `${plural(figures.books, 'book')} in ${figures.year}` : 'No comparison'}</Text>
          </Row>
        ) : null}
      </Section>

      <Section title="Timer">
        <Toggle label="Keep the screen on" note="While the clock is running." value={lib.settings.awake !== false} onChange={(on) => act((db) => setKeepAwake(db, on))} />
        {Platform.OS === 'ios' ? (
          <Toggle
            label="Live Activity"
            note="The running lap on the Lock Screen and in the Dynamic Island, with Pause and Lap buttons."
            value={lib.settings.live_activity !== false}
            onChange={(on) => act((db) => setLiveActivity(db, on))}
          />
        ) : null}
      </Section>

      {lib.hidden.length ? (
        <Section title="Discover">
          <View>
            <Row onPress={() => act(unhideAll)} label={`Bring back ${lib.hidden.length} hidden picks`}>
              <Text>Bring back hidden picks</Text>
              <Text variant="caption">{plural(lib.hidden.length, 'pick')} hidden</Text>
            </Row>
          </View>
        </Section>
      ) : null}
    </Screen>
  );
}
