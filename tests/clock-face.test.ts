// The clock face picked in Settings, Appearance: Original unless changed, kept with the other
// settings, and every face showing the same time on the timer.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import * as T from '../lib/timer';
import { CLOCK_FACES, handMove, REWIND_MS, type ClockFaceName } from '../lib/clockFace';
import { DEFAULT_SETTINGS } from '../lib/types';
import { contrast } from '../theme/custom';
import { palettes } from '../theme/tokens';
import { device, FakeCloud, settle } from './helpers/cloud';
import { memoryDb, seed } from './sqlite';

type El = ReactElement<Record<string, any>>;

let mockDb: ReturnType<typeof memoryDb>;
let mockLive: T.Live;
let mockNow = 0;
let mockHeight = 844;
// There is no renderer in this project. While the hands are drawn, what they remember is kept here from one draw to the next.
const mockHands = { on: false, at: 0, slots: [] as any[], effects: [] as (() => void)[], moves: [] as { to: number; duration: number }[] };
const mockKept = (first: () => object) => (mockHands.on ? (mockHands.slots[mockHands.at++] ??= first()) : first());
jest.mock('react', () => ({
  ...(jest.requireActual('react') as object),
  useEffect: (run: () => void) => mockHands.on && mockHands.effects.push(run),
  useRef: (current: unknown) => mockKept(() => ({ current })),
}));
jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-keep-awake', () => ({}));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
// The Node preset compiles react-native's exports to react-native-web's own modules.
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: mockHeight, fontScale: 1 }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: () => null, createAnimatedComponent: (c: unknown) => c },
  Easing: { inOut: () => 0, out: () => 0 },
  ReduceMotion: {},
  useAnimatedProps: (read: () => object) => read(),
  useAnimatedStyle: (read: () => object) => read(),
  useSharedValue: (value: number) => mockKept(() => ({ value })),
  withTiming: (to: number, { duration }: { duration: number }) => (mockHands.moves.push({ to, duration }), to),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 47, bottom: 34 }) }));
jest.mock('../components/Countdown', () => ({ Countdown: () => null }));
jest.mock('../components/controls', () => ({ Button: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/CustomLook', () => ({ CustomLook: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ COLUMN: 640, Empty: () => null, Figures: () => null, Panel: () => null, Screen: () => null, Section: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useAttempt: () => ({ error: '', attempt: (f: () => void) => f() }), useClose: () => () => {}, useNow: () => mockNow }));
jest.mock('../lib/actions', () => ({}));
jest.mock('../lib/confirm', () => ({}));
jest.mock('../lib/store', () => {
  const settings = () => jest.requireActual<typeof import('../lib/db/read')>('../lib/db/read').readSettings(mockDb);
  return {
    act: (change: (db: typeof mockDb) => void) => change(mockDb),
    useBook: () => ({ title: 'Middlemarch', total_pages: 800 }),
    useLib: () => ({ settings: settings() }),
    useLive: () => mockLive,
    useStore: (pick: (s: object) => unknown) => pick({ verdict: null, lib: { settings: settings() } }),
  };
});
/* eslint-disable import/first */
import { Circle } from 'react-native-svg';
import { ClockFace, Hands, ringSize, timeEms } from '../components/ClockFace';
import { Segments } from '../components/controls';
import { Section } from '../components/layout';
import { Text } from '../components/Text';
import SettingsAppearance from '../screens/SettingsAppearance';
import Timer from '../screens/Timer';
/* eslint-enable import/first */

function elements(node: ReactNode): El[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== 'object' || !('props' in node)) return [];
  const el = node as El;
  return [el, ...elements(el.props.children)];
}
const words = (el: El) => [el.props.children].flat().join('');

/** What the timer draws for the running lap, with everything around it kept apart. */
function timer() {
  const screen = elements(Timer());
  const face = screen.find((e) => e.type === ClockFace)!;
  const drawn = elements(ClockFace(face.props as never));
  const figures = drawn.find((e) => e.type === (Text as unknown) && e.props.accessibilityRole === 'timer');
  return {
    face: face.props.face as ClockFaceName,
    size: face.props.size as number,
    /** What a screen reader finds as the timer, and says. */
    spoken: drawn.filter((e) => e.props.accessibilityRole === 'timer').map((e) => e.props.accessibilityLabel),
    figures,
    time: figures && words(figures),
    lines: drawn.filter((e) => e.type === (Text as unknown) && e !== figures).map(words),
    hands: drawn.find((e) => e.type === Hands)?.props as { seconds: number; size: number; running: boolean } | undefined,
    drawn,
    rest: JSON.stringify(screen.filter((e) => e.type !== ClockFace && !elements(e.props.children).some((x) => x.type === ClockFace)).map((e) => e.props)),
  };
}

/** Draw the hands at a lap time, let them move, and read where they came to rest. */
function hands(seconds: number, running = true) {
  mockHands.on = true;
  const draw = () => {
    mockHands.at = 0;
    mockHands.effects = [];
    return elements(Hands({ seconds, size: 200, running }));
  };
  mockHands.moves = [];
  draw();
  mockHands.effects.forEach((run) => run());
  const drawn = draw();
  mockHands.on = false;
  const bars = drawn.filter((e) => 'angle' in e.props);
  const [track, fill] = drawn.filter((e) => e.type === Circle);
  const angle = (e: El) => ((e.props.angle.value % 360) + 360) % 360;
  return {
    second: angle(bars.at(-1)!),
    minute: angle(bars.at(-2)!),
    hour: bars.length > 2 ? angle(bars[0]) : null,
    ring: 1 - fill.props.animatedProps.strokeDashoffset / fill.props.strokeDasharray[0],
    ringWidth: [track.props.strokeWidth, fill.props.strokeWidth],
    colors: new Set([fill.props.stroke, bars.at(-1)!.props.color]),
    moves: mockHands.moves,
  };
}

const picker = () => elements(SettingsAppearance()).find((e) => e.type === (Segments as unknown) && e.props.label === 'Clock face')!;

const MIN = 60_000;
// Ten pages at a minute a page: ten minutes to beat. Starts at 1, since a zero start reads as paused.
const start = (par: number | null = 60) => T.startLive({ sessionId: 's1', bookId: 'b1', startPage: 100, lapPages: 10, par }, 1);

beforeEach(() => {
  mockDb = memoryDb();
  mockLive = start();
  mockNow = 1 + 4 * MIN;
  mockHeight = 844;
  mockHands.slots = [];
});

describe('the setting', () => {
  test('is Original until changed, with nothing stored', () => {
    expect(DEFAULT_SETTINGS.clock_face).toBeUndefined();
    expect(readSettings(mockDb).clock_face).toBeUndefined();
    expect(picker().props.value).toBe('original');
    expect(timer().face).toBe('original');
  });

  test('the picker offers the three faces by name, and each pick is kept and drawn', () => {
    expect(picker().props.options).toEqual([['original', 'Original'], ['dial', 'Dial'], ['hybrid', 'Hybrid']]);
    const notes = new Set<string>();
    for (const face of ['dial', 'hybrid', 'original'] as const) {
      picker().props.onChange(face);
      expect(readSettings(mockDb).clock_face).toBe(face);
      expect(picker().props.value).toBe(face);
      expect(timer().face).toBe(face);
      notes.add(elements(SettingsAppearance()).find((e) => e.type === (Section as unknown) && e.props.title === 'Clock face')!.props.note);
    }
    expect(notes.size).toBe(3);
  });

  test('an unknown face is refused, and one already stored reads as Original', () => {
    expect(() => W.setClockFace(mockDb, 'sundial' as never)).toThrow();
    W.setSetting(mockDb, 'clock_face', 'sundial' as never);
    expect(readSettings(mockDb).clock_face).toBeUndefined();
    expect(timer().face).toBe('original');
  });

  test('travels with a backup, never replaces a choice made here, and drops a bad value', () => {
    importLibrary(mockDb, seed());
    W.setClockFace(mockDb, 'dial');
    const file = JSON.parse(JSON.stringify(exportLibrary(readLibrary(mockDb), () => null)));
    const fresh = memoryDb();
    importLibrary(fresh, file);
    expect(readSettings(fresh).clock_face).toBe('dial');
    const chosen = memoryDb();
    W.setClockFace(chosen, 'hybrid');
    importLibrary(chosen, file);
    expect(readSettings(chosen).clock_face).toBe('hybrid');
    const bad = memoryDb();
    importLibrary(bad, { books: [], laps: [], notes: [], settings: { clock_face: 'sundial' } } as never);
    expect(readSettings(bad).clock_face).toBeUndefined();
  });

  test('syncs to another device', async () => {
    const cloud = new FakeCloud();
    const phone = device(cloud, 'phone');
    const ipad = device(cloud, 'ipad');
    W.setClockFace(phone.db, 'hybrid');
    await settle([phone, ipad], Date.parse('2026-12-27T03:00:00Z'));
    expect(readSettings(ipad.db).clock_face).toBe('hybrid');
  });
});

describe('the faces on the timer', () => {
  const each = <R,>(read: () => R) => CLOCK_FACES.map((f) => (W.setClockFace(mockDb, f), read()));

  test('Original is the large figures, the margin line and the bar, with no hands', () => {
    const t = timer();
    expect(t.hands).toBeUndefined();
    expect(t.figures!.props).toMatchObject({ variant: 'timer', color: 'ink', numberOfLines: 1, adjustsFontSizeToFit: true, accessibilityLabel: 'Current lap 4 minutes 0 seconds' });
    expect(t.figures!.props.style).toEqual([{ alignSelf: 'stretch', textAlign: 'center' }, false]);
    expect(t.lines).toEqual(['6:00 left to beat 10:00']);
    expect(t.drawn.some((e) => e.props.style?.width === '40%' && e.props.style.height === 4)).toBe(true);
  });

  test('Dial is hands only; Hybrid is the same clock with the time in the middle', () => {
    const [, dial, hybrid] = each(timer);
    expect(dial.figures).toBeUndefined();
    expect(hybrid.time).toBe('4:00');
    expect(dial.hands).toEqual({ seconds: 240, size: dial.size, running: true });
    expect(hybrid.hands).toEqual(dial.hands);
  });

  test.each([0, 999, 59_999, 9 * MIN + 59_400, 61 * MIN + 1500])('every face says the same time and margin %i ms in, running, paused and resumed', (ms) => {
    mockNow = 1 + ms;
    const read = () => each(timer).map((t) => [t.spoken, t.lines]);
    const running = read();
    expect(running[0][0]).toHaveLength(1);
    expect(new Set(running.map((r) => JSON.stringify(r))).size).toBe(1);
    const written = each(timer).map((t) => t.time);
    expect(written[2]).toBe(written[0]);
    mockLive = T.pause(mockLive, mockNow);
    mockNow += 20 * MIN;
    expect(each(timer).map((t) => t.time)).toEqual(written);
    expect(each(timer).map((t) => t.hands?.running)).toEqual([undefined, false, false]);
    mockLive = T.resume(mockLive, mockNow);
    expect(read()).toEqual(running);
  });

  test('nothing else on the timer changes with the face', () => {
    mockLive = T.lap(mockLive, 800, [], 1 + 3 * MIN)!.live;
    expect(new Set(each(() => timer().rest)).size).toBe(1);
  });

  test('the 15 second buttons sit at the middle of the clock on every face; only Original lifts them past an hour', () => {
    const flat = (style: unknown) => Object.assign({}, ...[style].flat(9).filter(Boolean));
    const row = () => {
      const face = elements(Timer()).find((e) => e.type === ClockFace)!;
      const holder = elements(ClockFace(face.props as never)).find((e) => [e.props.children].flat().includes(face.props.beside))!;
      // Beside the figures or the clock itself, so its height is theirs and the middle is their middle.
      expect(elements(holder).some((e) => e.type === Hands || e.props.accessibilityRole === 'timer')).toBe(true);
      const beside = face.props.beside as El;
      expect(beside.props.children.map((b: El) => b.props.title)).toEqual(['-15s', '+15s']);
      return flat(beside.props.style);
    };
    for (const r of each(row)) expect(r).toMatchObject({ position: 'absolute', top: 0, bottom: 0, alignItems: 'center', justifyContent: 'space-between' });
    expect(each(row).map((r) => r.transform)).toEqual([undefined, undefined, undefined]);
    mockNow = 1 + 61 * MIN;
    expect(each(row).map((r) => !!r.transform)).toEqual([true, false, false]);
  });

  test('the clock is no wider than 220, and fits small phones and iPads', () => {
    const room = { top: 47, bottom: 34, fontScale: 1, compact: false, height: 844 };
    expect(ringSize(room)).toBe(167);
    expect(ringSize({ ...room, height: 667, top: 20, bottom: 12, compact: true })).toBe(120);
    expect(ringSize({ ...room, fontScale: 3 })).toBeLessThan(167);
    expect(ringSize({ ...room, height: 1366 })).toBe(220);
    // Room for a 44pt button each side of it, on the narrowest phone and the tallest.
    for (const [width, height] of [[320, 568], [375, 667], [375, 812], [390, 844], [402, 874], [440, 956]]) {
      const size = ringSize({ ...room, height, ...(height < 740 && { top: 20, bottom: 12, compact: true }) });
      expect((Math.min(360, width - 40) - size) / 2 - 44).toBeGreaterThanOrEqual(8);
    }
  });

  test('the figures keep their size from 0:00 to 59:59, and are smaller past an hour or in Typewriter', () => {
    expect(timeEms('0:05', false)).toBe(timeEms('59:59', false));
    expect(timeEms('1:00:00', false)).toBeGreaterThan(timeEms('59:59', false));
    expect(timeEms('59:59', true)).toBeGreaterThan(timeEms('59:59', false));
    W.setClockFace(mockDb, 'hybrid');
    const plain = timer().figures!.props.style.fontSize;
    W.setFont(mockDb, 'mono');
    expect(timer().figures!.props.style.fontSize).toBeLessThan(plain);
  });

  test('the hands and ring stand out from the page on every theme', () => {
    for (const { bg, accent, ink, dim } of Object.values(palettes)) for (const tone of [accent, ink, dim]) expect(contrast(tone, bg)).toBeGreaterThanOrEqual(3);
  });
});

describe('the hands', () => {
  test('the ring fills with the seconds, level with the second hand, as thick as the bar on Tonight', () => {
    const at = hands(6 * 60 + 20);
    expect(at.second).toBeCloseTo(120);
    expect(at.ring).toBeCloseTo(1 / 3);
    expect(at.minute).toBeCloseTo(38);
    expect(at.ringWidth).toEqual([6, 6]);
    expect(at.colors).toEqual(new Set([palettes.night.accent]));
  });

  test('an hour hand appears only once a lap passes an hour', () => {
    expect(hands(3599).hour).toBeNull();
    mockHands.slots = [];
    expect(hands(5400).hour).toBeCloseTo(45);
  });

  test('a second passing is one short step, and nothing moves in between', () => {
    hands(59);
    expect(hands(59.6).moves).toEqual([]);
    const top = hands(60);
    expect(top.moves[0].duration).toBeLessThan(250);
    expect(top.second).toBeCloseTo(0);
    expect(top.ring).toBeCloseTo(0);
  });

  test('a new lap winds every hand back to the top, and the next second carries on', () => {
    hands(6 * 60 + 20);
    const lap = hands(0);
    expect(lap.moves).toEqual([0, 0, 0].map((to) => ({ to, duration: REWIND_MS })));
    expect([lap.second, lap.minute, lap.ring]).toEqual([0, 0, 0]);
    expect(hands(1).second).toBeCloseTo(6);
  });

  test('starting over runs backwards, the second hand by an extra turn; other moves take the short way', () => {
    expect(handMove('second', 380, 0)).toEqual([480, 0]);
    expect(handMove('minute', 380, 0)).toEqual([38, 0]);
    // Exactly on the hour the minute hand is already at the top.
    expect(handMove('minute', 3600, 0)).toEqual([0, 0]);
    expect(handMove('minute', 3600, 1)[0]).toBeGreaterThan(handMove('minute', 3600, 1)[1]);
    expect(handMove('second', 59, 60)).toEqual([354, 360]);
    // Undo lap, or 15 seconds taken off.
    expect(handMove('second', 320, 305)).toEqual([120, 30]);
    expect(handMove('second', 5, 350)).toEqual([30, -60]);
  });
});
