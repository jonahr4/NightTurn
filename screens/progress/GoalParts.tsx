// Pieces shared by the Books view and the Goals sheet: the paced yearly goal, one-tap goal chips,
// and a milestone with its bar.
import { useRouter } from 'expo-router';
import { View, type ViewProps } from 'react-native';
import { Chips } from '../../components/controls';
import { Meter, Panel } from '../../components/layout';
import { Text } from '../../components/Text';
import { setGoals } from '../../lib/db/write';
import { plural } from '../../lib/format';
import type { YearPace } from '../../lib/goals';
import { haptic } from '../../lib/haptics';
import type { Milestone } from '../../lib/insights';
import { act, useStore } from '../../lib/store';
import { space, useColors } from '../../theme';

export const toneOf = (pace: YearPace) => (pace.status === 'ahead' || pace.status === 'on' || pace.status === 'done' ? 'good' : pace.status === 'behind' ? 'bad' : 'ink');

/** Books done against the goal, with a mark where an even pace would be today. */
export function PaceBar({ pace }: { pace: YearPace }) {
  const c = useColors();
  const evenAt = Math.min(100, (pace.expected / pace.goal) * 100);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`${pace.done} of ${pace.goal} books. An even pace would be at ${Math.floor(pace.expected)} by today. ${pace.words}`}>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: c.raised, overflow: 'hidden' }}>
        <View style={{ width: `${Math.min(100, (pace.done / pace.goal) * 100)}%`, height: 10, backgroundColor: c.accent }} />
      </View>
      <View style={{ position: 'absolute', left: `${evenAt}%`, marginLeft: -1, top: -4, width: 2, height: 18, backgroundColor: c.ink, opacity: 0.7 }} />
    </View>
  );
}

/** The yearly goal in full: the bar, what the mark means, the verdict and what it takes. */
export function GoalPace({ pace, minutes, style }: { pace: YearPace; minutes: number | null; style?: ViewProps['style'] }) {
  return (
    <Panel style={style}>
      <View style={{ gap: space.sm }}>
        <PaceBar pace={pace} />
        <Text variant="caption">The mark is where an even pace would be today: {Math.floor(pace.expected)} books.</Text>
      </View>
      <Text variant="heading" color={toneOf(pace)}>
        {pace.words}
      </Text>
      {pace.status !== 'done' ? (
        <Text color="dim">
          {pace.left} to go in {plural(pace.nightsLeft, 'night')}: about {plural(pace.pagesNight, 'page')} a night{minutes ? `, or ${minutes} minutes at your usual pace` : ''}.
        </Text>
      ) : null}
    </Panel>
  );
}

/** A goal in one tap. */
export function SetGoal({ year }: { year: string }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.xs }}>
      <Text variant="label">Set a goal for {year}</Text>
      <Chips
        options={[['12', '12 books'], ['24', '24 books'], ['30', '30 books'], ['52', '52 books'], ['other', 'Other']]}
        value={null}
        onChange={(v) => {
          if (v === 'other') return router.setParams({ edit: '1' });
          act((db) => setGoals(db, Number(v), useStore.getState().lib.settings.goals.pages_day));
          haptic.select();
        }}
      />
    </View>
  );
}

/** One milestone: what it is and what is left on one line, a bar of where you are against it, and the two numbers. */
export function Reach({ m }: { m: Milestone }) {
  return (
    <View accessible accessibilityLabel={`${m.title}. ${m.of}. ${m.left}.`} style={{ gap: space.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.md }}>
        <Text weight="600" style={{ flex: 1 }} numberOfLines={2}>
          {m.title}
        </Text>
        <Text variant="label" color="accent">
          {m.left}
        </Text>
      </View>
      <Meter value={m.current} max={m.target} label={m.title} />
      <Text variant="caption">{m.of}</Text>
    </View>
  );
}
