// The first-run welcome. Three steps on one stage, driven by one spring: the mark rises in the
// middle, docks into the corner as the reader dials in a goal, then a slow wall of covers leads
// into finding their first book. Research behind each choice is in the onboarding PR (#32).
// Shown once (lib/welcome.ts).
import { useRouter } from 'expo-router';
import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Keyboard, StyleSheet, TextInput, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Button } from '../components/controls';
import { Cover } from '../components/Cover';
import { Icon } from '../components/Icon';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { coverHeight } from '../lib/coverSize';
import { dayOf } from '../lib/dates';
import { haptic } from '../lib/haptics';
import { BOOK_OUTLINE_PATHS, MOON_BOX, MOON_PATH, PAGE_PATHS } from '../lib/mark';
import { act, useLib, useStore } from '../lib/store';
import {
  BOOKS_MAX,
  booksQuestion,
  clampBooks,
  DIAL_MAX,
  dialAngle,
  dialBooks,
  dialExact,
  finishWelcome,
  goalFacts,
  PAGES_MAX,
  PAGES_QUESTION,
  pagesAt,
  stepPages,
  suggestedBooks,
  touchAngle,
  typedBooks,
  WALL_BOOKS,
  wallColumns,
  type Fact,
} from '../lib/welcome';
import { radius, serif, space, TARGET, type, useColors, useLight } from '../theme';

/**
 * Apple's "duration and bounce" spring (WWDC23 Animate with springs), 0.55s with 0.15 bounce,
 * turned into the mass/stiffness/damping Reanimated takes: stiffness (2π/d)², damping 4π(1-b)/d.
 */
const STEP = { mass: 1, stiffness: 130, damping: 19.4 };
/** The dial's needle and spines chase the finger on a quick, barely bouncy spring. */
const FOLLOW = { mass: 1, stiffness: 320, damping: 30 };

/** The moonrise waits a beat after the app opens, then takes its time so it is seen. */
const RISE_DELAY = 1000;
const RISE_TIME = 2600;
/** The words arrive as the moon is nearly up. */
const WORDS_DELAY = RISE_DELAY + 1700;
const WORDS_TIME = 900;

const HERO = 156;
const STEPS = 3;
// Docked, the mark sits where the app's wordmark does (components/Mark, Masthead): a 26pt mark
// centred in the TopBar's row, which starts space.md under the safe area. The mark is drawn below
// the welcome's own top padding (space.sm) and its 2pt progress rule.
const DOCKED = 26;
const DOCK_Y = space.md + (TARGET - DOCKED) / 2 - space.sm - 2;
const WORD_GAP = space.sm;
const WORD_LINE = 24;

export default function Welcome() {
  const router = useRouter();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const screen = useWindowDimensions();
  const { settings } = useLib();
  const cloud = useStore((s) => s.cloud);

  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(0);
  const at = useSharedValue(0);
  const done = useRef(false);
  const [hero, setHero] = useState<{ x: number; y: number } | null>(null);

  const today = dayOf();
  const [books, setBooks] = useState(settings.goals.books_year || suggestedBooks(today));
  const [pages, setPages] = useState(settings.goals.pages_day || 0);

  const go = (n: number) => {
    Keyboard.dismiss();
    setStep(n);
    setSeen((s) => Math.max(s, n));
    at.value = reduce ? withTiming(n, { duration: 0 }) : withSpring(n, STEP);
  };

  const leave = (choices: Parameters<typeof finishWelcome>[1], then?: () => void) => {
    done.current = true;
    Keyboard.dismiss();
    act((db) => finishWelcome(db, choices));
    router.back();
    if (then) setTimeout(then, 350);
  };
  const skip = () => leave(null);
  const finish = (then?: () => void) => leave({ books_year: books, pages_day: pages }, then);

  // Leaving any other way (Android back) counts as a skip, so it never comes back uninvited.
  useEffect(
    () => () => {
      if (!done.current) act((db) => finishWelcome(db, null));
    },
    [],
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {seen >= 1 ? <CoverWall at={at} running={step === 2 && !reduce} /> : null}

      <View style={{ flex: 1, paddingTop: insets.top + space.sm, paddingBottom: Math.max(insets.bottom, space.lg) }}>
        <Progress at={at} />

        <View style={{ flex: 1 }}>
          <Stage index={0} at={at} current={step} style={styles.centred}>
            <View
              style={{ width: HERO, height: HERO }}
              onLayout={(e: LayoutChangeEvent) => {
                const { x, y } = e.nativeEvent.layout;
                setHero({ x, y });
              }}
            />
            <Intro k={0} reduce={reduce}>
              <Text variant="display" center>
                NightTurn
              </Text>
            </Intro>
            <Intro k={1} reduce={reduce}>
              <Text variant="title" color="dim" center>
                {'Track your reading speed.\nWatch it climb.'}
              </Text>
            </Intro>
            <Intro k={2} reduce={reduce}>
              <Text center style={{ maxWidth: 320 }}>
                Start the timer when you read. NightTurn works out your pages a minute and shows you getting faster.
              </Text>
            </Intro>
            <Intro k={3} reduce={reduce}>
              <Text variant="caption" center>
                {cloud ? 'No account. Your library stays on your devices and in your own iCloud.' : 'No account. Everything stays on this device.'}
              </Text>
            </Intro>
          </Stage>

          <Stage index={1} at={at} current={step} style={{ alignItems: 'center' }}>
            <Rise at={at} index={1} k={0}>
              <Text variant="title" center accessibilityRole="header">
                Set your goals
              </Text>
            </Rise>
            <Rise at={at} index={1} k={1} style={{ alignItems: 'center', gap: space.xs }}>
              <Text center color="dim" numberOfLines={1}>
                {booksQuestion(screen.width, screen.height)}
              </Text>
              <BooksDial value={books} onChange={setBooks} reduce={reduce} year={today.slice(0, 4)} />
            </Rise>
            <Rise at={at} index={1} k={2} style={{ alignSelf: 'stretch', gap: space.sm }}>
              <Text center color="dim" numberOfLines={1}>
                {PAGES_QUESTION}
              </Text>
              <PagesRuler value={pages} onChange={setPages} reduce={reduce} />
            </Rise>
            <Rise at={at} index={1} k={3}>
              <Facts facts={goalFacts(books, pages, today)} reduce={reduce} />
            </Rise>
          </Stage>

          <Stage index={2} at={at} current={step} style={styles.centred}>
            <Rise at={at} index={2} k={0}>
              <Text variant="display" center style={{ maxWidth: 320 }}>
                What are you reading?
              </Text>
            </Rise>
            <Rise at={at} index={2} k={1}>
              <Text center color="dim" style={{ maxWidth: 300 }}>
                Find it, then time tonight&apos;s pages.
              </Text>
            </Rise>
            <Rise at={at} index={2} k={2}>
              <Button kind="primary" icon="search" title="Add or browse books" style={{ paddingHorizontal: space.xl }} onPress={() => finish(() => router.push('/discover'))} />
            </Rise>
          </Stage>

          <Moon at={at} reduce={reduce} hero={hero} />
        </View>

        <View style={styles.footer}>
          {step === 0 ? (
            <>
              <Button kind="primary" title="Set a goal" onPress={() => go(1)} />
              <Button kind="text" title="Skip, take me in" accessibilityHint="Opens the app. Nothing is saved." onPress={skip} />
            </>
          ) : step === 1 ? (
            <>
              <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
                <Back onPress={() => go(0)} />
                <Button kind="primary" style={{ flex: 1 }} title="Next" onPress={() => go(2)} />
              </View>
              <Button kind="text" title="Skip, take me in" accessibilityHint="Opens the app. Nothing is saved." onPress={skip} />
            </>
          ) : (
            <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
              <Back onPress={() => go(1)} />
              <Button kind="text" style={{ flex: 1 }} title="Look around first" onPress={() => finish()} />
              <View style={{ width: 56 }} />
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function Back({ onPress }: { onPress: () => void }) {
  const c = useColors();
  return (
    <Press accessibilityLabel="Back" onPress={onPress} style={[styles.back, { backgroundColor: c.raised }]}>
      <Icon name="back" size={20} color={c.ink} />
    </Press>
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
 * The mark from the icon, centred on the first page. A second after opening, the moon rises
 * slowly from behind the book and turns upright. Past the first step the whole mark glides up
 * into the top left and the name joins it, the same size and place as the wordmark in the app,
 * so finishing the welcome lands on a header that is already there.
 */
const Moon = memo(function Moon({ at, reduce, hero }: { at: SharedValue<number>; reduce: boolean; hero: { x: number; y: number } | null }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  // The TopBar's row is capped and centred on wide screens; follow it.
  const dockX = (width - Math.min(width - space.side * 2, 640 - space.side * 2)) / 2;
  const rise = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) rise.value = withDelay(RISE_DELAY, withTiming(1, { duration: RISE_TIME, easing: Easing.bezier(0.3, 0, 0.15, 1) }));
  }, [reduce, rise]);

  const heroX = hero?.x ?? (width - HERO) / 2;
  const heroY = hero?.y ?? 0;
  const box = useAnimatedStyle(() => {
    const t = interpolate(at.value, [0, 1], [0, 1], Extrapolation.CLAMP);
    const scale = interpolate(t, [0, 1], [1, DOCKED / HERO]);
    // Scale about the top left corner, so the arithmetic for the docked spot stays simple.
    return {
      opacity: hero ? 1 : 0,
      transform: [{ translateX: interpolate(t, [0, 1], [heroX, dockX]) }, { translateY: interpolate(t, [0, 1], [heroY, DOCK_Y]) }, { scale }],
    };
  });
  const moon = useAnimatedStyle(() => ({
    opacity: interpolate(rise.value, [0, 0.35], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: (1 - rise.value) * HERO * 0.34 }, { rotate: `${(1 - rise.value) * -24}deg` }],
  }));
  // The name slides out from behind the mark over the last stretch of the glide.
  const word = useAnimatedStyle(() => {
    const t = interpolate(at.value, [0.45, 1], [0, 1], Extrapolation.CLAMP);
    return { opacity: hero ? t : 0, transform: [{ translateX: (1 - t) * -10 }] };
  });

  return (
    <>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.mark, { left: dockX + DOCKED + WORD_GAP, top: DOCK_Y + (DOCKED - WORD_LINE) / 2 }, word]}
      >
        <Text style={{ fontFamily: serif, fontSize: 18, lineHeight: WORD_LINE }} maxFontSizeMultiplier={1.3} numberOfLines={1}>
          NightTurn
        </Text>
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.mark, { width: HERO, height: HERO, transformOrigin: 'top left' }, box]}
      >
        {/* Clipped at the book's lower edge, so the rising moon never shows beneath the pages. */}
        <View style={{ position: 'absolute', left: 0, top: 0, width: HERO, height: HERO * 0.88, overflow: 'hidden' }}>
          <Animated.View style={[StyleSheet.absoluteFill, moon]}>
            <Svg width={HERO} height={HERO} viewBox={MOON_BOX}>
              <Path d={MOON_PATH} fill={c.accent} />
            </Svg>
          </Animated.View>
        </View>
        <Svg width={HERO} height={HERO} viewBox={MOON_BOX} style={StyleSheet.absoluteFill}>
          {BOOK_OUTLINE_PATHS.map((d) => (
            <Path key={d} d={d} fill={c.bg} />
          ))}
          {PAGE_PATHS.map((d) => (
            <Path key={d} d={d} fill={c.ink} />
          ))}
        </Svg>
      </Animated.View>
    </>
  );
});

/** One step. All three share the spring: the one leaving drifts and fades as the next arrives. */
function Stage({ index, at, current, style, children }: { index: number; at: SharedValue<number>; current: number; style?: object; children: ReactNode }) {
  const moving = useAnimatedStyle(() => {
    const d = at.value - index;
    return {
      opacity: interpolate(Math.abs(d), [0, 0.55], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: interpolate(d, [-1, 0, 1], [56, 0, -56], Extrapolation.CLAMP) }],
    };
  });
  const here = current === index;
  return (
    <Animated.View
      pointerEvents={here ? 'box-none' : 'none'}
      accessibilityElementsHidden={!here}
      importantForAccessibility={here ? 'auto' : 'no-hide-descendants'}
      style={[StyleSheet.absoluteFill, styles.stage, style, moving]}
    >
      {children}
    </Animated.View>
  );
}

/** A line on the first page. It waits for the moon, then settles in, one line after another. */
function Intro({ k, reduce, children }: { k: number; reduce: boolean; children: ReactNode }) {
  const shown = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) shown.value = withDelay(WORDS_DELAY + k * 160, withTiming(1, { duration: WORDS_TIME, easing: Easing.out(Easing.cubic) }));
  }, [k, reduce, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: (1 - shown.value) * 14 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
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

// Spine heights vary like a real shelf, fixed by position (the same rhythm as the Books tab).
const HEIGHTS = [30, 34, 27, 35, 31, 26, 33, 29, 34, 27, 32, 30, 35, 28, 33, 31, 29];
const LABELS = [0, 10, 20, 30, 40, 50, 60];
// The dial's spines start this far in from its edge and run inward at this share of a shelf spine.
// Unfilled they rest at SPINE_REST of that, and grow inward to full length as the goal passes.
const SPINE_TOP = 2;
const SPINE_SCALE = 0.62;
const SPINE_REST = 0.55;
// The thumb rides the middle of a half-grown spine, between the resting ones ahead and the full ones behind.
const SPINE_MID = SPINE_TOP + (((SPINE_REST + 1) / 2) * SPINE_SCALE * HEIGHTS.reduce((a, b) => a + b, 0)) / HEIGHTS.length / 2 + 2.2;
const THUMB = 26;

/**
 * Books this year as a gauge: one book spine per book around the rim, like the marks on a
 * speedometer. Drag anywhere on it, round and round, and a thumb rides the rim under the finger
 * while the spines fill, with a tick at each book. Tap the number in the middle to type one
 * instead (up to 100; the dial pegs at 60).
 *
 * The drag runs on the UI thread: the thumb and spines move on the same frame as the finger, and
 * React only hears about it when the goal changes by a whole book. Waiting for React (and a spring
 * after it) on every touch is what made the dial feel slow to follow (PR #32, round 4).
 */
const BooksDial = memo(function BooksDial({ value, onChange, reduce, year }: { value: number; onChange: (n: number) => void; reduce: boolean; year: string }) {
  const c = useColors();
  const light = useLight();
  const { width, height } = useWindowDimensions();
  // The goals page also holds a heading, two questions, the ruler and the facts; leave them room.
  const D = Math.round(Math.min(width - space.side * 2, 310, height * 0.38, height - 460));
  const mid = D / 2;
  // Where the thumb is, in books (not rounded while a finger is on it).
  const shown = useSharedValue(Math.min(value, DIAL_MAX));
  // The goal as the UI thread last set it, and whether a finger is down.
  const held = useSharedValue(value);
  const dragging = useSharedValue(false);
  const last = useRef(value);
  const [typing, setTyping] = useState<string | null>(null);

  useEffect(() => {
    last.current = value;
    // A drag already put the thumb under the finger; only typed or VoiceOver changes animate here.
    if (dragging.value) return;
    held.value = value;
    shown.value = reduce ? Math.min(value, DIAL_MAX) : withSpring(Math.min(value, DIAL_MAX), FOLLOW);
  }, [value, reduce, shown, held, dragging]);

  const set = (n: number) => {
    const v = clampBooks(n);
    if (v === last.current) return;
    last.current = v;
    if (v % 10 === 0) haptic.tap();
    else haptic.select();
    onChange(v);
  };
  const dismiss = () => Keyboard.dismiss();

  const follow = (x: number, y: number) => {
    'worklet';
    // The middle belongs to the number; only the rim turns the dial.
    if (Math.hypot(x - mid, y - mid) < mid * 0.3) return;
    const angle = touchAngle(x, y, mid, mid);
    shown.value = Math.min(dialExact(angle, held.value), DIAL_MAX);
    const n = dialBooks(angle, held.value);
    if (n !== held.value) {
      held.value = n;
      scheduleOnRN(set, n);
    }
  };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      dragging.value = true;
      cancelAnimation(shown);
      scheduleOnRN(dismiss);
      follow(e.x, e.y);
    },
    onUpdate: (e) => follow(e.x, e.y),
    onFinalize: () => {
      dragging.value = false;
      // Let go between two books and the thumb settles onto the one the goal says.
      shown.value = reduce ? Math.min(held.value, DIAL_MAX) : withSpring(Math.min(held.value, DIAL_MAX), FOLLOW);
    },
  });

  // The thumb rides the middle of the spines, under the finger, clear of the numbers inside.
  const track = mid - SPINE_MID;
  const thumb = useAnimatedStyle(() => ({ transform: [{ rotate: `${dialAngle(shown.value)}deg` }] }));
  const labelR = mid - 40;
  const field = Math.min(132, Math.round(D * 0.42));

  return (
    <View
      style={{ width: D, height: Math.round(D * 0.86) }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Books in ${year}`}
      accessibilityValue={{ text: value ? String(value) : 'No goal' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const n = clampBooks(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1));
        set(n);
        AccessibilityInfo.announceForAccessibility(n ? `${n} books` : 'No book goal');
      }}
    >
      <GestureDetector gesture={pan}>
        {/* The touch area is the dial's own box, so the ends of the rim near the bottom take a finger too. */}
        <View style={StyleSheet.absoluteFill}>
          <View pointerEvents="none" style={{ width: D, height: D, position: 'absolute' }}>
            {Array.from({ length: DIAL_MAX }, (_, i) => (
              <DialSpine key={i} i={i} shown={shown} D={D} />
            ))}
            <Animated.View style={[StyleSheet.absoluteFill, thumb]}>
              <View style={{ position: 'absolute', left: mid - THUMB / 2, top: mid - track - THUMB / 2, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: c.accent, borderWidth: 3, borderColor: c.bg }} />
            </Animated.View>
            {LABELS.map((n) => {
              const a = (dialAngle(n) * Math.PI) / 180;
              return (
                <View key={n} style={{ position: 'absolute', width: 32, left: mid + labelR * Math.sin(a) - 16, top: mid - labelR * Math.cos(a) - 9, alignItems: 'center' }}>
                  <Text variant="caption" allowFontScaling={false} style={{ fontSize: 11, lineHeight: 18 }}>
                    {n}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      </GestureDetector>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: mid - 34, alignItems: 'center' }}>
        <TextInput
          value={typing ?? String(value)}
          onFocus={() => setTyping(String(value))}
          onChangeText={(t) => {
            const digits = t.replace(/\D/g, '').slice(0, 3);
            setTyping(digits);
            set(typedBooks(digits));
          }}
          onBlur={() => setTyping(null)}
          keyboardType="number-pad"
          maxLength={3}
          selectTextOnFocus
          keyboardAppearance={light ? 'light' : 'dark'}
          accessibilityLabel={`Books in ${year}, type a number up to ${BOOKS_MAX}`}
          style={[type.display, { fontFamily: serif, color: c.ink, textAlign: 'center', width: field, paddingVertical: 0, borderBottomWidth: 1, borderColor: c.line }]}
        />
        <Text variant="caption" center>
          {value ? `${value === 1 ? 'book' : 'books'} in ${year}` : 'no book goal'}
        </Text>
      </View>
    </View>
  );
});

/** One spine on the dial's rim. It stands up and takes the accent as the needle passes it. */
const DialSpine = memo(function DialSpine({ i, shown, D }: { i: number; shown: SharedValue<number>; D: number }) {
  const c = useColors();
  const angle = dialAngle(i + 0.5);
  const h = Math.round(HEIGHTS[(i * 7) % HEIGHTS.length] * SPINE_SCALE);
  const style = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, shown.value - i));
    return { backgroundColor: interpolateColor(p, [0, 1], [c.line, c.accent]), transform: [{ scaleY: SPINE_REST + (1 - SPINE_REST) * p }] };
  });
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${angle}deg` }] }]}>
      <Animated.View style={[{ position: 'absolute', top: SPINE_TOP, left: D / 2 - 2, width: 4, height: h, borderRadius: radius.spine, transformOrigin: 'top' }, style]} />
    </View>
  );
});

const TICKS = 41;

/**
 * Pages a night on a ruler drawn like the edge of a book's pages. Drag or tap along it; it
 * moves in fives, with a tick each step and a firmer one every 25.
 */
const PagesRuler = memo(function PagesRuler({ value, onChange, reduce }: { value: number; onChange: (n: number) => void; reduce: boolean }) {
  const c = useColors();
  const [w, setW] = useState(0);
  // Like the dial, the drag runs on the UI thread and tells React only when the goal changes.
  const width = useSharedValue(0);
  const shown = useSharedValue(value / PAGES_MAX);
  const held = useSharedValue(value);
  const dragging = useSharedValue(false);
  const last = useRef(value);

  useEffect(() => {
    last.current = value;
    if (dragging.value) return;
    held.value = value;
    shown.value = reduce ? value / PAGES_MAX : withSpring(value / PAGES_MAX, FOLLOW);
  }, [value, reduce, shown, held, dragging]);

  const set = (n: number) => {
    if (n === last.current) return;
    last.current = n;
    if (n % 25 === 0) haptic.tap();
    else haptic.select();
    onChange(n);
  };
  const dismiss = () => Keyboard.dismiss();
  const follow = (x: number) => {
    'worklet';
    if (!width.value) return;
    const f = Math.max(0, Math.min(1, x / width.value));
    shown.value = f;
    const n = pagesAt(f);
    if (n !== held.value) {
      held.value = n;
      scheduleOnRN(set, n);
    }
  };
  const pan = usePanGesture({
    minDistance: 0,
    onBegin: (e) => {
      dragging.value = true;
      cancelAnimation(shown);
      scheduleOnRN(dismiss);
      follow(e.x);
    },
    onUpdate: (e) => follow(e.x),
    onFinalize: () => {
      dragging.value = false;
      shown.value = reduce ? held.value / PAGES_MAX : withSpring(held.value / PAGES_MAX, FOLLOW);
    },
  });
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: shown.value * w - 11 }] }));

  return (
    <View
      style={{ gap: space.xs, alignItems: 'center' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Pages a night"
      accessibilityValue={{ text: value ? `${value} pages` : 'No goal' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => set(stepPages(value, e.nativeEvent.actionName === 'increment' ? 1 : -1))}
    >
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
        <Text variant="figure">{value || 'No'}</Text>
        <Text color="dim">{value ? 'pages a night' : 'nightly page goal'}</Text>
      </View>
      <GestureDetector gesture={pan}>
        <View style={{ alignSelf: 'stretch', height: 44, justifyContent: 'flex-end' }} onLayout={(e) => {
            width.value = e.nativeEvent.layout.width;
            setW(e.nativeEvent.layout.width);
          }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 30 }}>
            {Array.from({ length: TICKS }, (_, i) => (
              <RulerTick key={i} at={i / (TICKS - 1)} major={i % 10 === 0} mid={i % 2 === 0} shown={shown} />
            ))}
          </View>
          <View style={{ height: 2, backgroundColor: c.line }} />
          {w ? <Animated.View pointerEvents="none" style={[styles.thumb, { backgroundColor: c.accent, borderColor: c.bg }, thumb]} /> : null}
        </View>
      </GestureDetector>
    </View>
  );
});

const RulerTick = memo(function RulerTick({ at, major, mid, shown }: { at: number; major: boolean; mid: boolean; shown: SharedValue<number> }) {
  const c = useColors();
  const style = useAnimatedStyle(() => ({ backgroundColor: shown.value + 0.001 >= at && shown.value > 0 ? c.accent : c.line }));
  return <Animated.View style={[{ width: 2, height: major ? 28 : mid ? 18 : 11, borderRadius: 1 }, style]} />;
});

/** What the goal works out to, as one or two small tiles. Each one springs in when it changes. */
function Facts({ facts, reduce }: { facts: Fact[]; reduce: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, justifyContent: 'center' }} accessible accessibilityLiveRegion="polite" accessibilityLabel={facts.map((f) => `${f.big}, ${f.small}`).join('. ')}>
      {facts.map((f) => (
        <FactTile key={`${f.kind}:${f.big}`} fact={f} reduce={reduce} />
      ))}
    </View>
  );
}

function FactTile({ fact, reduce }: { fact: Fact; reduce: boolean }) {
  const c = useColors();
  const shown = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) shown.value = withSpring(1, STEP);
  }, [reduce, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scale: 0.92 + 0.08 * shown.value }] }));
  return (
    <Animated.View style={[styles.tile, { backgroundColor: c.surface }, style]}>
      {fact.kind === 'books' ? <MiniSpines /> : <MiniMoon />}
      <View>
        <Text variant="heading">{fact.big}</Text>
        <Text variant="caption">{fact.small}</Text>
      </View>
    </Animated.View>
  );
}

function MiniSpines() {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 22 }}>
      {[16, 21, 13].map((h, i) => (
        <View key={i} style={{ width: 4, height: h, borderRadius: radius.spine, backgroundColor: c.accent }} />
      ))}
    </View>
  );
}

function MiniMoon() {
  const c = useColors();
  return (
    <Svg width={22} height={22} viewBox={MOON_BOX}>
      <Path d={MOON_PATH} fill={c.accent} />
    </Svg>
  );
}

const WALL_COLUMNS = 4;
const WALL_GAP = 10;

/**
 * The last page's backdrop: columns of well-known covers drifting slowly upward, each column at
 * its own speed, dimmed so the words and the button stay the brightest thing on screen.
 */
const CoverWall = memo(function CoverWall({ at, running }: { at: SharedValue<number>; running: boolean }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = Math.floor((width - WALL_GAP * (WALL_COLUMNS + 1)) / WALL_COLUMNS);
  const h = coverHeight(w);
  const cols = wallColumns(WALL_BOOKS, WALL_COLUMNS);
  const fade = useAnimatedStyle(() => ({ opacity: interpolate(at.value, [1.15, 2], [0, 1], Extrapolation.CLAMP) }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, fade]}>
      <View style={{ flexDirection: 'row', gap: WALL_GAP, paddingHorizontal: WALL_GAP }}>
        {cols.map((col, k) => (
          <WallColumn key={k} books={col} w={w} h={h} k={k} running={running} />
        ))}
      </View>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="wall-v" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={c.bg} stopOpacity={0.92} />
            <Stop offset="0.3" stopColor={c.bg} stopOpacity={0.6} />
            <Stop offset="0.7" stopColor={c.bg} stopOpacity={0.6} />
            <Stop offset="1" stopColor={c.bg} stopOpacity={0.96} />
          </LinearGradient>
          <RadialGradient id="wall-r" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={c.bg} stopOpacity={0.85} />
            <Stop offset="1" stopColor={c.bg} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#wall-v)" />
        <Rect x="-10%" y="20%" width="120%" height="60%" fill="url(#wall-r)" />
      </Svg>
    </Animated.View>
  );
});

function WallColumn({ books, w, h, k, running }: { books: { title: string; cover: string }[]; w: number; h: number; k: number; running: boolean }) {
  const set = books.length * (h + WALL_GAP);
  const y = useSharedValue(0);
  useEffect(() => {
    if (!running) return;
    // Pick up from wherever it stopped, so going back and forth never makes it jump.
    const from = y.value;
    const time = (52000 + k * 9000) * (1 - from / -set);
    y.value = withTiming(-set, { duration: time, easing: Easing.linear }, (finished) => {
      if (finished) {
        y.value = 0;
        y.value = withRepeat(withTiming(-set, { duration: 52000 + k * 9000, easing: Easing.linear }), -1, false);
      }
    });
    return () => cancelAnimation(y);
  }, [running, k, set, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[{ gap: WALL_GAP, marginTop: -((k * 53) % 120) }, style]}>
      {[...books, ...books].map((b, i) => (
        <View key={i} style={{ opacity: 0.75 }}>
          <Cover book={b} width={w} />
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  rule: { height: 2, marginHorizontal: space.side, borderRadius: 1, overflow: 'hidden' },
  mark: { position: 'absolute', left: 0, top: 0, zIndex: 1 },
  stage: { paddingHorizontal: space.side, paddingTop: space.xxxl + space.lg, gap: space.lg },
  centred: { paddingTop: 0, justifyContent: 'center', alignItems: 'center' },
  footer: { paddingHorizontal: space.side, gap: space.xs },
  back: { width: 56, height: 56, borderRadius: radius.action, alignItems: 'center', justifyContent: 'center' },
  thumb: { position: 'absolute', left: 0, bottom: -9, width: 22, height: 22, borderRadius: 11, borderWidth: 3 },
  tile: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.panel, minWidth: 140 },
});
