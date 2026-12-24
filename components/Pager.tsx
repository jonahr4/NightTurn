// Soft pages, Apple Health style: arrows either side of a title, a horizontal swipe to turn,
// and the new page sliding in from the side it came from. Instant under Reduce Motion.
import { useMemo, useRef, type ReactNode } from 'react';
import { PanResponder, View } from 'react-native';
import Animated, { ReduceMotion, SlideInLeft, SlideInRight } from 'react-native-reanimated';
import { space } from '../theme';
import { IconButton } from './controls';
import { Text } from './Text';

type Props = {
  title: string;
  subtitle?: string;
  /** Changes with the page, so the content slides in fresh. */
  pageKey: string;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  backLabel: string;
  forwardLabel: string;
  children: ReactNode;
};

export function Pager({ title, subtitle, pageKey, canBack, canForward, onBack, onForward, backLabel, forwardLabel, children }: Props) {
  const dir = useRef(0);
  const back = () => {
    dir.current = -1;
    onBack();
  };
  const forward = () => {
    dir.current = 1;
    onForward();
  };
  const latest = useRef({ back, forward, canBack, canForward });
  latest.current = { back, forward, canBack, canForward };
  const swipe = useMemo(
    () =>
      PanResponder.create({
        // Only a clearly sideways drag turns the page; vertical scrolling stays with the screen.
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderRelease: (_, g) => {
          const l = latest.current;
          if (g.dx > 48 && l.canBack) l.back();
          else if (g.dx < -48 && l.canForward) l.forward();
        },
      }),
    [],
  );
  const entering = dir.current > 0 ? SlideInRight : dir.current < 0 ? SlideInLeft : null;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="back" label={backLabel} disabled={!canBack} onPress={back} />
        <View style={{ flex: 1, alignItems: 'center' }} accessible accessibilityRole="header" accessibilityLabel={`${title}${subtitle ? `, ${subtitle}` : ''}`}>
          <Text variant="heading">{title}</Text>
          {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
        </View>
        <IconButton icon="chevron" label={forwardLabel} disabled={!canForward} onPress={forward} />
      </View>
      <View {...swipe.panHandlers} style={{ overflow: 'hidden' }}>
        <Animated.View key={pageKey} entering={entering?.duration(240).reduceMotion(ReduceMotion.System)}>
          {children}
        </Animated.View>
      </View>
    </View>
  );
}
