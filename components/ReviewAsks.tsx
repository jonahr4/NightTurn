import { useState } from 'react';
import { readAsks, setStopped } from '../lib/review';
import { database } from '../lib/store';
import { Toggle } from './controls';
import { Section } from './layout';

/** The way out of App Store review prompts. Kept on this device, so it is read here and not from the library. */
export function ReviewAsks() {
  const [stopped, setOn] = useState(() => readAsks(database()).stopped);
  return (
    <Section title="App Store reviews" note="After a good reading session, NightTurn may show Apple's rating prompt. Three times at most, months apart.">
      <Toggle
        label="Don't ask me again"
        value={stopped}
        onChange={(on) => {
          setStopped(database(), on);
          setOn(on);
        }}
      />
    </Section>
  );
}
