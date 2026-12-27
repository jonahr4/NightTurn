// The clock face picked in Settings, Appearance: Original unless changed, kept with the other
// settings, and every face showing the same time on the timer.
import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import type { ReactElement, ReactNode } from 'react';
import { exportLibrary, importLibrary } from '../lib/db/import';
import { readLibrary, readSettings } from '../lib/db/read';
import * as W from '../lib/db/write';
import * as T from '../lib/timer';
import { CLOCK_FACES, DEFAULT_SETTINGS, type ClockFaceName } from '../lib/types';
import { contrast } from '../theme/custom';
import { palettes } from '../theme/tokens';
import { device, FakeCloud, settle } from './helpers/cloud';
import { memoryDb, seed } from './sqlite';

type El = ReactElement<Record<string, any>>;

let mockDb: ReturnType<typeof memoryDb>;
let mockLive: T.Live;
let mockNow = 0;
let mockHeight = 844;
jest.mock('react', () => ({ ...(jest.requireActual('react') as object), useEffect: () => {}, useRef: (current: unknown) => ({ current }) }));
jest.mock('@shopify/flash-list', () => ({ FlashList: () => null }));
jest.mock('expo-keep-awake', () => ({}));
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
// The Node preset compiles react-native's exports to react-native-web's own modules.
jest.mock('react-native-web/dist/exports/useWindowDimensions', () => ({ __esModule: true, default: () => ({ width: 390, height: mockHeight, fontScale: 1 }) }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: () => null }, ReduceMotion: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 47, bottom: 34 }) }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null, Circle: () => null }));
jest.mock('../components/controls', () => ({ Button: () => null, IconButton: () => null, Segments: () => null }));
jest.mock('../components/CustomLook', () => ({ CustomLook: () => null }));
jest.mock('../components/Icon', () => ({ Icon: () => null }));
jest.mock('../components/layout', () => ({ COLUMN: 640, Empty: () => null, Figures: () => null, Panel: () => null, Screen: () => null, Section: () => null }));
jest.mock('../components/Press', () => ({ Press: () => null }));
jest.mock('../components/Text', () => ({ Text: () => null }));
jest.mock('../hooks', () => ({ useClose: () => () => {}, useNow: () => mockNow }));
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
import { ClockFace, ringSize, timeEms } from '../components/ClockFace';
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
  const clock = drawn.find((e) => e.props.accessibilityRole === 'timer')!;
  const rings = drawn.filter((e) => e.type === Circle);
  return {
    face: face.props.face as ClockFaceName,
    clock,
    time: words(clock),
    lines: drawn.filter((e) => e.type === (Text as unknown) && e !== clock).map(words),
    rings,
    /** The part of the ring that is filled, 0 to 1. */
    filled: rings[1] ? rings[1].props.strokeDasharray[0] / rings[1].props.strokeDasharray[1] : 0,
    rest: JSON.stringify(screen.filter((e) => e.type !== ClockFace && !elements(e.props.children).some((x) => x.type === ClockFace)).map((e) => e.props)),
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

  test('Original is the large figures, the margin line and the bar, with no ring', () => {
    const t = timer();
    expect(t.rings).toHaveLength(0);
    expect(t.clock.props).toMatchObject({ variant: 'timer', color: 'ink', numberOfLines: 1, adjustsFontSizeToFit: true, accessibilityLabel: 'Current lap 4 minutes 0 seconds' });
    expect(t.clock.props.style).toEqual([{ alignSelf: 'stretch', textAlign: 'center' }, false]);
    expect(t.lines).toEqual(['6:00 left to beat 10:00']);
    const face = elements(Timer()).find((e) => e.type === ClockFace)!;
    expect(elements(ClockFace(face.props as never)).some((e) => e.props.style?.width === '40%' && e.props.style.height === 4)).toBe(true);
  });

  test('Dial is a ring round the time; Hybrid adds the margin line and larger figures', () => {
    const [, dial, hybrid] = each(timer);
    for (const t of [dial, hybrid]) expect(t.filled).toBeCloseTo(0.4);
    expect(dial.lines).toEqual([]);
    expect(dial.clock.props.accessibilityLabel).toBe('Current lap 4 minutes 0 seconds. 6:00 left to beat 10:00');
    expect(hybrid.lines).toEqual(['6:00 left to beat 10:00']);
    expect(hybrid.clock.props.style.fontSize).toBeGreaterThan(dial.clock.props.style.fontSize);
  });

  test.each([0, 999, 59_999, 9 * MIN + 59_400, 61 * MIN + 1500])('all three write the same time %i ms in, running, paused and resumed', (ms) => {
    mockNow = 1 + ms;
    const running = each(() => timer().time);
    expect(new Set(running).size).toBe(1);
    mockLive = T.pause(mockLive, mockNow);
    mockNow += 20 * MIN;
    expect(each(() => timer().time)).toEqual(running);
    expect(each(() => timer().clock.props.color)).toEqual(['dim', 'dim', 'dim']);
    mockLive = T.resume(mockLive, mockNow);
    expect(each(() => timer().time)).toEqual(running);
    expect(each(() => timer().clock.props.color)).toEqual(['ink', 'ink', 'ink']);
  });

  test('the ring turns from ahead to behind only past the time to beat, and stays full', () => {
    W.setClockFace(mockDb, 'dial');
    const { good, bad } = palettes.night;
    const at = (ms: number) => ((mockNow = 1 + ms), timer());
    expect(at(9.9 * MIN).filled).toBeLessThan(1);
    expect(at(9.9 * MIN).rings[1].props.stroke).toBe(good);
    expect(at(12 * MIN).filled).toBe(1);
    expect(at(12 * MIN).rings[1].props.stroke).toBe(bad);
  });

  test('with no pace on record the ring stays empty', () => {
    mockLive = start(null);
    for (const t of each(timer).slice(1)) expect(t.rings).toHaveLength(1);
  });

  test('nothing else on the timer changes with the face', () => {
    mockLive = T.lap(mockLive, 800, [], 1 + 3 * MIN)!.live;
    expect(new Set(each(() => timer().rest)).size).toBe(1);
  });

  test('the ring fits small phones, tall phones and iPads', () => {
    const room = { top: 47, bottom: 34, fontScale: 1, compact: false, height: 844 };
    expect(ringSize('dial', room)).toBe(232);
    expect(ringSize('hybrid', room)).toBe(209);
    expect(ringSize('dial', { ...room, height: 667, top: 20, bottom: 12, compact: true })).toBe(164);
    expect(ringSize('dial', { ...room, fontScale: 3 })).toBeLessThan(232);
    expect(ringSize('dial', { ...room, height: 1366 })).toBe(300);
    expect(ringSize('dial', { ...room, height: 400 })).toBe(120);
  });

  test('the figures keep their size from 0:00 to 59:59, and are smaller past an hour or in Typewriter', () => {
    expect(timeEms('0:05', false)).toBe(timeEms('59:59', false));
    expect(timeEms('1:00:00', false)).toBeGreaterThan(timeEms('59:59', false));
    expect(timeEms('59:59', true)).toBeGreaterThan(timeEms('59:59', false));
    W.setClockFace(mockDb, 'hybrid');
    const plain = timer().clock.props.style.fontSize;
    W.setFont(mockDb, 'mono');
    expect(timer().clock.props.style.fontSize).toBeLessThan(plain);
  });

  test('ring colours stand out from the page on every theme', () => {
    for (const { bg, good, bad } of Object.values(palettes)) for (const tone of [good, bad]) expect(contrast(tone, bg)).toBeGreaterThanOrEqual(3);
  });
});
