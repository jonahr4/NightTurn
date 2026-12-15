// The first-run welcome. Three steps on one stage, driven by one spring: the mark rises,
// then docks into the corner as the reader sets a goal and tries a pretend lap.
// See the onboarding PR for the research behind each choice. Shown once (lib/welcome.ts).
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Button, Chips } from '../components/controls';
import { Icon } from '../components/Icon';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { verdictWords } from '../lib/actions';
import { clock } from '../lib/format';
import { haptic } from '../lib/haptics';
import { dayOf } from '../lib/dates';
import { BOOKS_MAX, BOOK_PRESETS, DEMO_SPEED, demoLap, finishWelcome, goalLine, PAGE_PRESETS, stepBooks, suggestedBooks, type DemoLap } from '../lib/welcome';
import { act, useLib } from '../lib/store';
import { LAP_SIZES } from '../lib/types';
import { BOOK_OUTLINE_PATHS, MOON_BOX, MOON_PATH, PAGE_PATHS } from '../lib/mark';
import { CHROME_SCALE, radius, space, TARGET, useColors } from '../theme';

/**
 * Apple's "duration and bounce" spring (WWDC23 Animate with springs), 0.55s with 0.15 bounce,
 * turned into the mass/stiffness/damping Reanimated takes: stiffness (2π/d)², damping 4π(1-b)/d.
 */
const STEP = { mass: 1, stiffness: 130, damping: 19.4 };
/** The moonrise on first open: slower and with no bounce, like something rising. */
const RISE = { mass: 1, stiffness: 40, damping: 12.6 };

const HERO = 132;
const DOCKED = 40;
const STEPS = 3;

export default function Welcome() {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const settings = useLib().settings;

  const [step, setStep] = useState(0);
  const at = useSharedValue(0);
  const done = useRef(false);

  const today = dayOf();
  const [books, setBooks] = useState(settings.goals.books_year || suggestedBooks(today));
  const [pages, setPages] = useState(settings.goals.pages_day || 0);
  const [lap, setLap] = useState(settings.lap_pages);

  const go = (n: number) => {
    setStep(n);
    at.value = reduce ? withTiming(n, { duration: 0 }) : withSpring(n, STEP);
  };

  const leave = (choices: Parameters<typeof finishWelcome>[1], then?: () => void) => {
    done.current = true;
    act((db) => finishWelcome(db, choices));
    router.back();
    if (then) setTimeout(then, 350);
  };
  const skip = () => leave(null);
  const finish = (then?: () => void) => leave({ books_year: books, pages_day: pages, lap_pages: lap }, then);

  // Leaving any other way (Android back) counts as a skip, so it never comes back uninvited.
  useEffect(
    () => () => {
      if (!done.current) act((db) => finishWelcome(db, null));
    },
    [],
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.sm, paddingBottom: Math.max(insets.bottom, space.lg) }}>
      <Progress at={at} />
      <Moon at={at} reduce={reduce} top={insets.top} />

      <View style={{ flex: 1 }}>
        <Stage index={0} at={at} current={step}>
          <View style={{ height: HERO + space.xxxl }} />
          <Rise at={at} index={0} k={0}>
            <Text variant="display">NightTurn</Text>
          </Rise>
          <Rise at={at} index={0} k={1}>
            <Text variant="title" color="dim" style={{ maxWidth: 320 }}>
              A stopwatch for the pages you read in bed.
            </Text>
          </Rise>
          <Rise at={at} index={0} k={2}>
            <Text style={{ maxWidth: 340 }}>Time a sitting, ten pages at a time, and watch your pace settle over the year. There is no account. Everything stays on this phone.</Text>
          </Rise>
        </Stage>

        <Stage index={1} at={at} current={step}>
          <Rise at={at} index={1} k={0}>
            <Text variant="title">How much this year?</Text>
          </Rise>
          <Rise at={at} index={1} k={1}>
            <BooksPicker value={books} onChange={setBooks} reduce={reduce} />
          </Rise>
          <Rise at={at} index={1} k={2} style={{ gap: space.sm }}>
            <Text variant="label">Pages a night</Text>
            <Chips
              options={PAGE_PRESETS.map((n) => [String(n), n ? String(n) : 'None'] as [string, string])}
              value={String(pages)}
              onChange={(v) => {
                haptic.select();
                setPages(Number(v));
              }}
            />
          </Rise>
          <Rise at={at} index={1} k={3}>
            <Text variant="caption" accessibilityLiveRegion="polite">
              {goalLine(books, pages, today)} You can change it any time in Goals.
            </Text>
          </Rise>
        </Stage>

        <Stage index={2} at={at} current={step}>
          <Rise at={at} index={2} k={0}>
            <Text variant="title">Tap Lap every {lap} pages.</Text>
          </Rise>
          <Rise at={at} index={2} k={1}>
            <Text color="dim">Each lap is weighed against your usual pace, so you see a sleepy night coming before it is half over. Try it.</Text>
          </Rise>
          <Rise at={at} index={2} k={2}>
            <DemoTimer active={step === 2} lapPages={lap} />
          </Rise>
          <Rise at={at} index={2} k={3} style={{ gap: space.sm }}>
            <Text variant="label">Pages per lap</Text>
            <Chips
              options={LAP_SIZES.map((n) => [String(n), `${n} pages`] as [string, string])}
              value={String(lap)}
              onChange={(v) => {
                haptic.select();
                setLap(Number(v));
              }}
            />
          </Rise>
        </Stage>
      </View>

      <View style={styles.footer}>
        {step === 0 ? (
          <>
            <Button kind="primary" title="Set a goal" onPress={() => go(1)} />
            <Button kind="text" title="Skip, take me in" accessibilityHint="Opens the app. Nothing is saved." onPress={skip} />
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
              <Press accessibilityLabel="Back" onPress={() => go(step - 1)} style={[styles.back, { backgroundColor: c.raised }]}>
                <Icon name="back" size={20} color={c.ink} />
              </Press>
              <Button kind="primary" style={{ flex: 1 }} title={step === 1 ? 'Next' : "Add the book I'm reading"} onPress={() => (step === 1 ? go(2) : finish(() => router.push('/add')))} />
            </View>
            <Button kind="text" title={step === 1 ? 'Skip, take me in' : 'Look around first'} onPress={step === 1 ? skip : () => finish()} />
          </>
        )}
      </View>
    </View>
  );
}

/** A thin rule across the top that fills as the steps go by. */
function Progress({ at }: { at: SharedValue<number> }) {
  const c = useColors();
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: interpolate(at.value, [0, STEPS - 1], [1 / STEPS, 1], Extrapolation.CLAMP) }] }));
  return (
    <View style={[styles.rule, { backgroundColor: c.line }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.accent, transformOrigin: 'left' }, fill]} />
    </View>
  );
}

/**
 * The mark from the icon. On first open the moon rises behind the book; past the first
 * step the whole mark glides up into the corner and stays, so the steps feel like one place.
 */
function Moon({ at, reduce, top }: { at: SharedValue<number>; reduce: boolean; top: number }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const rise = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) rise.value = withDelay(180, withSpring(1, RISE));
  }, [reduce, rise]);

  const heroX = space.side;
  const dockX = width - space.side - DOCKED;
  const box = useAnimatedStyle(() => {
    const t = interpolate(at.value, [0, 1], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(t, [0, 1], [1, DOCKED / HERO]);
    // Scale about the top left corner, so the arithmetic for the docked spot stays simple.
    return {
      transform: [{ translateX: interpolate(t, [0, 1], [heroX, dockX]) }, { translateY: interpolate(t, [0, 1], [72, space.lg]) }, { scale }],
    };
  });
  // The moon turns a little with each step. It is NightTurn, after all.
  const moon = useAnimatedStyle(() => ({
    opacity: interpolate(rise.value, [0, 0.6], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: (1 - rise.value) * HERO * 0.2 }, { rotate: `${at.value * 6}deg` }],
  }));

  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.mark, { top, width: HERO, height: HERO, transformOrigin: 'top left' }, box]}>
      <Animated.View style={[StyleSheet.absoluteFill, moon]}>
        <Svg width={HERO} height={HERO} viewBox={MOON_BOX}>
          <Path d={MOON_PATH} fill={c.accent} />
        </Svg>
      </Animated.View>
      <Svg width={HERO} height={HERO} viewBox={MOON_BOX} style={StyleSheet.absoluteFill}>
        {BOOK_OUTLINE_PATHS.map((d) => (
          <Path key={d} d={d} fill={c.bg} />
        ))}
        {PAGE_PATHS.map((d) => (
          <Path key={d} d={d} fill={c.ink} />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** One step. All three share the spring: the one leaving drifts and fades as the next arrives. */
function Stage({ index, at, current, children }: { index: number; at: SharedValue<number>; current: number; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const d = at.value - index;
    return {
      opacity: interpolate(Math.abs(d), [0, 0.55], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(d, [-1, 0, 1], [56, 0, -56], Extrapolation.CLAMP) }],
    };
  });
  const here = current === index;
  return (
    <Animated.View
      pointerEvents={here ? 'auto' : 'none'}
      accessibilityElementsHidden={!here}
      importantForAccessibility={here ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, styles.stage, style]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A line inside a step. Lines further down travel further, so a step settles top to bottom
 * off the same spring, with no timers to fall out of step when someone taps quickly.
 */
function Rise({ at, index, k, style, children }: { at: SharedValue<number>; index: number; k: number; style?: object; children: ReactNode }) {
  const moving = useAnimatedStyle(() => {
    const d = Math.min(1, Math.abs(at.value - index));
    return { transform: [{ translateY: d * (14 + k * 12) }] };
  });
  return <Animated.View style={[style, moving]}>{children}</Animated.View>;
}

/** Books this year: the number, a nudge either side, quick picks, and a shelf that fills. */
function BooksPicker({ value, onChange, reduce }: { value: number; onChange: (n: number) => void; reduce: boolean }) {
  const c = useColors();
  const set = (n: number) => {
    if (n === value) return;
    haptic.select();
    onChange(n);
    AccessibilityInfo.announceForAccessibility(n ? `${n} books` : 'No book goal');
  };
  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Press accessibilityLabel="One fewer book" disabled={value === 0} onPress={() => set(stepBooks(value, -1))} style={[styles.nudge, { backgroundColor: c.raised }]}>
          <Text variant="title">{"\u2212"}</Text>
        </Press>
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityRole="adjustable" accessibilityLabel="Books this year" accessibilityValue={{ text: value ? String(value) : 'No goal' }} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => set(stepBooks(value, e.nativeEvent.actionName === 'increment' ? 1 : -1))}>
          <Text variant="display">{value || 'None'}</Text>
          <Text variant="caption">{value === 1 ? 'book' : 'books'} this year</Text>
        </View>
        <Press accessibilityLabel="One more book" disabled={value === BOOKS_MAX} onPress={() => set(stepBooks(value, 1))} style={[styles.nudge, { backgroundColor: c.raised }]}>
          <Text variant="title">+</Text>
        </Press>
      </View>
      <Shelf count={value} reduce={reduce} />
      <Chips options={BOOK_PRESETS.map((n) => [String(n), String(n)] as [string, string])} value={BOOK_PRESETS.includes(value) ? String(value) : null} onChange={(v) => set(Number(v))} />
    </View>
  );
}

// Spine heights vary like a real shelf, fixed by position (the same rhythm as the Books tab).
const HEIGHTS = [30, 34, 27, 35, 31, 26, 33, 29, 34, 27, 32, 30, 35, 28, 33, 31, 29];
const SHOWN = 52;

/** One spine per book in the goal, up to a year of weeks. New spines spring up off the shelf. */
function Shelf({ count, reduce }: { count: number; reduce: boolean }) {
  const c = useColors();
  const shown = Math.min(SHOWN, count);
  const prev = useRef(shown);
  const from = prev.current;
  useEffect(() => {
    prev.current = shown;
  }, [shown]);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.shelf, { borderColor: c.line }]}>
      {Array.from({ length: shown }, (_, i) => (
        <Spine key={i} i={i} delay={i >= from ? (i - from) * 14 : 0} fresh={i >= from} reduce={reduce} />
      ))}
      {count > SHOWN ? (
        <Text variant="caption" style={{ marginLeft: space.xs }}>
          +{count - SHOWN}
        </Text>
      ) : null}
    </View>
  );
}

function Spine({ i, delay, fresh, reduce }: { i: number; delay: number; fresh: boolean; reduce: boolean }) {
  const c = useColors();
  const up = useSharedValue(fresh && !reduce ? 0 : 1);
  useEffect(() => {
    if (up.value < 1) up.value = withDelay(Math.min(delay, 400), withSpring(1, { mass: 0.6, stiffness: 320, damping: 16 }));
  }, [delay, up]);
  const style = useAnimatedStyle(() => ({ opacity: up.value < 0.05 ? 0 : 1, transform: [{ scaleY: up.value }] }));
  return <Animated.View style={[{ width: 4, height: HEIGHTS[(i * 7) % HEIGHTS.length], borderRadius: radius.spine, backgroundColor: c.accent, transformOrigin: 'bottom' }, style]} />;
}

/** A pretend timer, sped up, so the lap and the verdict can be felt before the first real night. */
function DemoTimer({ active, lapPages }: { active: boolean; lapPages: number }) {
  const c = useColors();
  const [started, setStarted] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [laps, setLaps] = useState<DemoLap[]>([]);
  const lapStart = useRef(0);

  useEffect(() => {
    if (!active) return;
    const t0 = Date.now();
    setStarted(t0);
    setNow(t0);
    lapStart.current = t0;
    setLaps([]);
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [active]);

  // A new lap size starts the pretend sitting again, so the page numbers stay honest.
  useEffect(() => {
    setLaps([]);
    lapStart.current = Date.now();
  }, [lapPages]);

  const elapsed = started ? ((now - started) * DEMO_SPEED) / 1000 : 0;
  const inLap = started ? ((now - lapStart.current) * DEMO_SPEED) / 1000 : 0;
  const last = laps[laps.length - 1];

  const tap = () => {
    if (!started || inLap < 5) return;
    const next = demoLap(laps, inLap, lapPages);
    setLaps([...laps.slice(-2), next]);
    lapStart.current = Date.now();
    haptic.lap();
    AccessibilityInfo.announceForAccessibility(`Lap ${next.n}, ${clock(next.seconds)}. ${verdictWords(next.delta)}.`);
  };

  return (
    <View style={[styles.demo, { backgroundColor: c.surface }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1 }}>
          <Text variant="figure" accessibilityLabel={`Pretend timer, ${clock(Math.floor(elapsed))}`}>
            {clock(Math.floor(elapsed))}
          </Text>
          <Text variant="caption">Pretend sitting, sped up {DEMO_SPEED} times</Text>
        </View>
        <Press accessibilityLabel={`Lap, ${lapPages} pages read`} onPress={tap} style={[styles.lap, { backgroundColor: c.accent }]}>
          <Text weight="600" maxFontSizeMultiplier={CHROME_SCALE} style={{ color: c.onAccent }}>
            Lap
          </Text>
        </Press>
      </View>
      <View style={{ minHeight: 64, justifyContent: 'center' }}>
        {last ? (
          <Verdict key={last.n} lap={last} />
        ) : (
          <Text variant="caption">Read along in your head. When you would be at page {lapPages}, tap Lap.</Text>
        )}
      </View>
    </View>
  );
}

function Verdict({ lap }: { lap: DemoLap }) {
  const reduce = useReducedMotion();
  const shown = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) shown.value = withSpring(1, STEP);
  }, [reduce, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * 8 }] }));
  const tone = lap.delta == null || Math.abs(lap.delta) < 1 ? 'ink' : lap.delta < 0 ? 'good' : 'bad';
  return (
    <Animated.View style={[{ gap: 2 }, style]}>
      <Text variant="label">
        Pages {lap.from} to {lap.to} in {clock(lap.seconds)}
      </Text>
      <Text variant="heading" color={tone}>
        {verdictWords(lap.delta)}
      </Text>
      <Text variant="caption">{lap.delta == null ? 'This sets your pace to beat. Tap again.' : 'than your usual pace. The real timer keeps this up all night.'}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rule: { height: 2, marginHorizontal: space.side, borderRadius: 1, overflow: 'hidden' },
  mark: { position: 'absolute', left: 0, zIndex: 1 },
  stage: { paddingHorizontal: space.side, paddingTop: space.xxxl + space.lg, gap: space.lg },
  footer: { paddingHorizontal: space.side, gap: space.xs },
  back: { width: 56, height: 56, borderRadius: radius.action, alignItems: 'center', justifyContent: 'center' },
  nudge: { width: TARGET + 4, height: TARGET + 4, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  shelf: { flexDirection: 'row', alignItems: 'flex-end', flexWrap: 'wrap', gap: 3, minHeight: 38, paddingBottom: 2, borderBottomWidth: 2 },
  demo: { borderRadius: radius.panel, padding: space.lg, gap: space.md },
  lap: { minWidth: 88, height: 56, borderRadius: radius.action, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg },
});
