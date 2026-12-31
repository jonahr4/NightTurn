import { View } from 'react-native';
import { Segments } from '../components/controls';
import { CustomLook } from '../components/CustomLook';
import { Icon } from '../components/Icon';
import { Panel, Screen, Section } from '../components/layout';
import { Press } from '../components/Press';
import { Text } from '../components/Text';
import { setClockFace, setFont, setSetting } from '../lib/db/write';
import type { ClockFaceName } from '../lib/clockFace';
import { act, useLib, useStore } from '../lib/store';
import { FONT_NAMES, THEMES, type FontName, type Settings, type ThemeName } from '../lib/types';
import { radius, space, TARGET, themeFor, useColors } from '../theme';
import { DEFAULT_LOOK } from '../theme/custom';
import { facesFor, FONT_INFO } from '../theme/fonts';

const THEME_NAMES: Record<ThemeName, string> = { system: 'System', night: 'Night', ember: 'Ember', paper: 'Paper', custom: 'Custom' };

const THEME_NOTES: Record<ThemeName, string> = {
  system: 'Follows this device: Paper in Light Mode, Night in Dark Mode.',
  night: 'The dark look: cream text on warm black. The default.',
  ember: 'Ember is true black with little blue light, for a dark room.',
  paper: 'The light look: dark ink on a warm, off-white page.',
  custom: 'Start from a base, then pick the accent and how bright the text is.',
};

const FACE_NOTES: Record<ClockFaceName, string> = {
  original: 'On the timer: the lap time in large figures.',
  dial: 'On the timer: clock hands, in a ring that fills with the seconds. They wind back on each lap.',
  hybrid: 'On the timer: the same hands and ring, with the lap time in figures in the middle.',
};

/** The one line under "Appearance" on the main Settings page. */
export const appearanceLine = (s: Pick<Settings, 'theme' | 'font'>) => `${THEME_NAMES[s.theme] ?? 'Night'}, ${FONT_INFO[s.font ?? 'classic'].name}`;

export default function SettingsAppearance() {
  const lib = useLib();
  const c = useColors();
  const theme = lib.settings.theme;
  const drawn = useStore((s) => themeFor(s.lib.settings.theme, s.scheme));
  const font = lib.settings.font ?? 'classic';
  const clockFace = lib.settings.clock_face ?? 'original';
  return (
    <Screen>
      <Section title="Theme" note={THEME_NOTES[theme] ?? THEME_NOTES.night} first>
        <Segments<ThemeName> label="Appearance" options={THEMES.map((t) => [t, THEME_NAMES[t]])} value={THEMES.includes(theme) ? theme : 'night'} onChange={(next) =>
            act((db) => {
              // The first time, Custom starts from the base you were on: the one showing, if that was System.
              if (next === 'custom' && !lib.settings.custom && drawn !== 'custom') setSetting(db, 'custom', { ...DEFAULT_LOOK, base: drawn });
              setSetting(db, 'theme', next);
            })
          }
        />
        {theme === 'custom' ? <CustomLook look={lib.settings.custom ?? DEFAULT_LOOK} /> : null}
      </Section>

      <Section title="Clock face" note={FACE_NOTES[clockFace]}>
        <Segments<ClockFaceName> label="Clock face" options={[['original', 'Original'], ['dial', 'Dial'], ['hybrid', 'Hybrid']]} value={clockFace} onChange={(face) => act((db) => setClockFace(db, face))} />
      </Section>

      <Section title="Font" note="Every font is built into the device, so nothing is downloaded.">
        <View accessibilityRole="radiogroup" accessibilityLabel="Font">
          {FONT_NAMES.map((f: FontName) => {
            const on = f === font;
            const face = facesFor(f);
            return (
              <Press
                key={f}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${FONT_INFO[f].name}. ${FONT_INFO[f].note}`}
                onPress={() => act((db) => setFont(db, f))}
                scale={0.985}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: face.display, fontSize: 20, lineHeight: 26 }}>{FONT_INFO[f].name}</Text>
                  <Text variant="caption" style={face.body ? { fontFamily: face.body } : undefined}>
                    {FONT_INFO[f].note}
                  </Text>
                </View>
                <View style={{ width: TARGET / 2, alignItems: 'center' }}>{on ? <Icon name="check" size={16} color={c.accent} /> : null}</View>
              </Press>
            );
          })}
        </View>
      </Section>

      <Section title="Preview">
        <Panel style={{ borderRadius: radius.panel }}>
          <Text variant="label" color="accent">
            Tonight
          </Text>
          <Text variant="title">The Remains of the Day</Text>
          <Text>Page 142 of 258. At your pace that is about an hour and a half to the last page.</Text>
          <Text variant="caption">Soft, standard and bright text differ only in how strongly the words stand out from the page.</Text>
        </Panel>
      </Section>
    </Screen>
  );
}
