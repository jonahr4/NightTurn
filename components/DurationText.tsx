// A typed session length, for where there is no countdown wheel (web preview, Android).
import { useState } from 'react';
import { clock, parseClock } from '../lib/format';
import { Field } from './controls';

export type DurationProps = { label: string; seconds: number | null; onChange: (seconds: number | null) => void; hint?: string; placeholder?: string };

export function DurationText({ label, seconds, onChange, hint, placeholder = 'Untimed' }: DurationProps) {
  const [text, setText] = useState(seconds ? clock(seconds) : '');
  const [bad, setBad] = useState(false);
  return (
    <Field
      label={label}
      value={text}
      onChangeText={(t) => {
        setText(t);
        const s = t.trim() ? parseClock(t) : null;
        setBad(!!t.trim() && !s);
        if (!t.trim() || s) onChange(s);
      }}
      keyboardType="numbers-and-punctuation"
      placeholder={placeholder}
      error={bad ? 'Time looks like 25:30, or 1:05:00.' : undefined}
      hint={hint ?? 'Minutes:seconds, or h:mm:ss. Empty if untimed.'}
    />
  );
}
