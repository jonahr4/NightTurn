// How the Live Activity looks. The 'widget' directive turns this function into source text that
// runs inside iOS's widget process, which has nothing from this file or the app: every value
// comes in as a prop, every helper is declared inside, and there are no hooks.
//
// The clocks are SwiftUI timer texts. iOS ticks them itself, with the app asleep.
import { Button, HStack, Image, ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  activityBackgroundTint,
  background,
  buttonStyle,
  font,
  foregroundStyle,
  frame,
  labelsHidden,
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  shapes,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import type { LiveActivityComponent } from 'expo-widgets';
import type { ActivityColors, ActivityProps } from './state';

export const layout: LiveActivityComponent<ActivityProps> = (p, env) => {
  'widget';
  // iOS ends a Live Activity after eight hours, so no clock needs to reach further.
  const FAR = 8 * 3600 * 1000;
  const from = new Date(p.startedAt);
  const crosses = p.budget ? p.startedAt + p.budget * 1000 : 0;
  // The app is usually asleep when a lap passes the time to beat. It set that moment as the
  // activity's stale date, so iOS redraws then and says so here.
  const behind = p.behind || (p.running && !!p.budget && !!env.isStale);
  const tone = (c: ActivityColors) => (!p.running ? c.dim : !p.budget ? c.ink : behind ? c.bad : c.good);

  const lapClock = (size: number, width: number, color: string) => {
    const look = [
      font({ size, weight: 'medium', design: 'serif' }),
      monospacedDigit(),
      foregroundStyle(color),
      lineLimit(1),
      minimumScaleFactor(0.5),
      multilineTextAlignment('trailing'),
      // A timer text asks for all the width there is; this holds it to what it needs.
      frame({ width, alignment: 'trailing' }),
    ];
    return p.running ? <Text timerInterval={{ lower: from, upper: new Date(p.startedAt + FAR) }} countsDown={false} modifiers={look} /> : <Text modifiers={look}>{p.held}</Text>;
  };

  // Never `fixedSize` on a timer text: its own width is endless, and SwiftUI crashes placing it.
  // `least` is how far the line may shrink. The expanded Dynamic Island shrinks a running one as
  // far as it is allowed even with room to spare, so there it may not.
  const paceLine = (size: number, c: ActivityColors, least = 0.7) => {
    const look = [font({ size, weight: 'medium' }), monospacedDigit(), foregroundStyle(p.budget ? tone(c) : c.dim), lineLimit(1), minimumScaleFactor(least), frame({ maxWidth: Infinity, alignment: 'leading' })];
    if (!p.budget) return <Text modifiers={look}>{p.note}</Text>;
    const words = behind ? ` over your usual ${p.budgetText}` : ` left to beat ${p.budgetText}`;
    const lead = behind ? 'Behind, ' : 'Ahead, ';
    if (!p.running) return <Text modifiers={look}>{`Paused. ${lead}${p.gap}${words}`}</Text>;
    // iOS can be a minute or two late with the redraw above, so a running lap does not claim to be
    // Ahead: "0:00 left to beat 10:00" stays true until it turns to Behind.
    return (
      <Text modifiers={look}>
        {behind ? <Text>{lead}</Text> : null}
        {behind ? (
          <Text timerInterval={{ lower: new Date(crosses), upper: new Date(crosses + FAR) }} countsDown={false} />
        ) : (
          <Text timerInterval={{ lower: from, upper: new Date(crosses) }} countsDown />
        )}
        <Text>{words}</Text>
      </Text>
    );
  };

  const button = (target: string, icon: 'pause.fill' | 'play.fill' | 'flag.fill', label: string, height: number, fill: string, ink: string) => (
    <Button target={target} modifiers={[buttonStyle('plain')]}>
      <HStack spacing={6} modifiers={[frame({ maxWidth: Infinity, minHeight: height, maxHeight: height }), background(fill, shapes.capsule())]}>
        <Image systemName={icon} size={13} color={ink} />
        <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(ink), lineLimit(1), minimumScaleFactor(0.7)]}>{label}</Text>
      </HStack>
    </Button>
  );
  // The same two the Timer has: Lap is the accent one, and turns into Resume while paused.
  const controls = (height: number, c: ActivityColors) =>
    !p.buttons ? null : (
      <HStack spacing={10}>
        {p.running ? button('pause', 'pause.fill', 'Pause', height, c.raised, c.ink) : button('resume', 'play.fill', 'Resume', height, c.accent, c.onAccent)}
        {p.lapAt ? button('lap', 'flag.fill', `Lap ${p.lapAt}`, height, c.accent, c.onAccent) : null}
      </HStack>
    );

  const title = (size: number, c: ActivityColors) => (
    <Text modifiers={[font({ size, weight: 'medium', design: 'serif' }), foregroundStyle(c.ink), lineLimit(1), frame({ maxWidth: Infinity, alignment: 'leading' })]}>{p.title}</Text>
  );
  const small = (text: string, c: ActivityColors) => <Text modifiers={[font({ size: 13 }), monospacedDigit(), foregroundStyle(c.dim), lineLimit(1), minimumScaleFactor(0.7)]}>{text}</Text>;
  const c = p.colors;
  const i = p.island;

  return {
    banner: (
      <VStack alignment="leading" spacing={7} modifiers={[padding({ horizontal: 16, vertical: 12 }), activityBackgroundTint(c.bg)]}>
        <HStack spacing={12}>
          <VStack alignment="leading" spacing={2}>
            {title(17, c)}
            {small([p.lap, p.pages].filter(Boolean).join(', '), c)}
          </VStack>
          {lapClock(34, 112, p.running ? c.ink : c.dim)}
        </HStack>
        {p.budget ? (
          p.running && !behind ? (
            <ProgressView timerInterval={{ lower: from, upper: new Date(crosses) }} countsDown={false} modifiers={[tint(c.good), labelsHidden()]} />
          ) : (
            <ProgressView value={behind ? 1 : p.done} modifiers={[tint(tone(c))]} />
          )
        ) : null}
        {paceLine(13, c)}
        {controls(38, c)}
      </VStack>
    ),
    // Apple Watch's Smart Stack and CarPlay: no room for more than the clock.
    bannerSmall: (
      <VStack alignment="leading" spacing={2} modifiers={[padding({ all: 8 }), activityBackgroundTint(c.bg)]}>
        {title(13, c)}
        <HStack>
          {small(p.lap, c)}
          <Spacer />
          {lapClock(22, 80, tone(c))}
        </HStack>
      </VStack>
    ),
    compactLeading: <Image systemName={p.running ? 'book.fill' : 'pause.fill'} size={14} color={i.accent} />,
    compactTrailing: lapClock(15, 46, tone(i)),
    minimal: lapClock(12, 34, tone(i)),
    expandedLeading: (
      <VStack alignment="leading" spacing={1} modifiers={[padding({ leading: 6 })]}>
        <Text modifiers={[font({ size: 17, weight: 'medium', design: 'serif' }), foregroundStyle(i.ink), lineLimit(1)]}>{p.lap}</Text>
        {small(p.pages.replace('pages ', 'p. '), i)}
      </VStack>
    ),
    expandedTrailing: lapClock(30, 100, p.running ? i.ink : i.dim),
    expandedBottom: (
      <VStack alignment="leading" spacing={6} modifiers={[padding({ horizontal: 6, top: 2 })]}>
        {title(15, i)}
        {paceLine(13, i, p.running ? 1 : 0.7)}
        {controls(36, i)}
      </VStack>
    ),
  };
};
