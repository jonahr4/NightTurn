// A badge's ladder drawn as a track: one stop per mark on a thin line, the line filled in the accent
// as far as you have climbed. Earned stops are filled with a tick, stops to come are hollow, and the
// badge on screen sits a little larger with a ring around it. Tapping a stop opens that badge. Short
// ladders sit centred under the page; long ones scroll sideways and open centred on the badge on screen.
import { type ComponentRef, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { space, useColors } from '../theme';
import { Icon } from './Icon';
import { Press } from './Press';
import { Text } from './Text';

export type Rung = { id: string; figure: string; name: string; earned: boolean; here: boolean };

const STEP = 56;
const DOT = 22;
const HERE = 30;

export function Ladder({ rungs, onOpen }: { rungs: Rung[]; onOpen: (id: string) => void }) {
  const c = useColors();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = Math.max(0, rungs.findIndex((r) => r.here));

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      // flexGrow lets the row fill the view so a short ladder can centre; a long one overflows and scrolls.
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.sm }}
      onLayout={(e) => {
        const width = e.nativeEvent.layout.width;
        scroll.current?.scrollTo({ x: Math.max(0, space.sm + at * STEP + STEP / 2 - width / 2), animated: false });
      }}
    >
      {rungs.map((r, i) => {
        const left = i === 0 ? 'transparent' : r.earned ? c.accent : c.line;
        const right = i === rungs.length - 1 ? 'transparent' : rungs[i + 1].earned ? c.accent : c.line;
        return (
          <Press
            key={r.id}
            accessibilityLabel={`${r.name}${r.earned ? ', earned' : ', not earned yet'}${r.here ? ', showing now' : '. Opens that badge'}`}
            accessibilityState={{ selected: r.here }}
            onPress={() => (r.here ? undefined : onOpen(r.id))}
            scale={0.92}
            style={{ width: STEP, minWidth: STEP, alignItems: 'center', gap: space.sm, paddingVertical: space.xs }}
          >
            <View style={{ width: STEP, height: HERE, flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1, height: 2, backgroundColor: left }} />
              <View style={{ width: HERE, height: HERE, alignItems: 'center', justifyContent: 'center', borderRadius: HERE / 2, borderWidth: r.here ? 2 : 0, borderColor: c.accent }}>
                <View
                  style={{
                    width: r.here ? DOT : DOT - 4,
                    height: r.here ? DOT : DOT - 4,
                    borderRadius: DOT / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: r.earned ? c.accent : c.surface,
                    borderWidth: r.earned ? 0 : 2,
                    borderColor: r.here ? c.accent : c.line,
                  }}
                >
                  {r.earned ? <Icon name="check" size={r.here ? 12 : 10} color={c.onAccent} weight="bold" /> : null}
                </View>
              </View>
              <View style={{ flex: 1, height: 2, backgroundColor: right }} />
            </View>
            <Text variant="caption" center maxFontSizeMultiplier={1.2} numberOfLines={1} color={r.here ? 'ink' : r.earned ? 'accent' : 'dim'} style={{ fontWeight: r.here ? '700' : '500' }}>
              {r.figure}
            </Text>
          </Press>
        );
      })}
    </ScrollView>
  );
}
