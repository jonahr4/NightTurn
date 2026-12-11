// The typefaces on offer. Each is a system face, so nothing is downloaded and every one
// works offline. `display` sets titles, headings and big figures; `body` sets everything else.
// A missing `body` leaves the system sans in place.
import { Platform } from 'react-native';
import type { FontName } from '../lib/types';
import { serif } from './tokens';

type Faces = { display: string; body?: string };

const sans = Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui, -apple-system, "Segoe UI", sans-serif' })!;
const pick = (ios: string, android: string, web: string) => Platform.select({ ios, android, default: web })!;

const georgia = pick('Georgia', 'serif', 'Georgia, "Times New Roman", serif');
const palatino = pick('Palatino', 'serif', 'Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif');
const mono = pick('Courier New', 'monospace', '"Courier New", Courier, monospace');

export const FACES: Record<FontName, Faces> = {
  classic: { display: serif! },
  book: { display: serif!, body: serif! },
  georgia: { display: georgia, body: georgia },
  palatino: { display: palatino, body: palatino },
  modern: { display: sans, body: sans },
  mono: { display: mono, body: mono },
};

export const FONT_INFO: Record<FontName, { name: string; note: string }> = {
  classic: { name: 'Classic', note: 'Serif titles, plain text. The default.' },
  book: { name: 'Book', note: 'Serif everywhere, like a printed page.' },
  georgia: { name: 'Georgia', note: 'Sturdy and open, easy at night.' },
  palatino: { name: 'Palatino', note: 'Calligraphic and warm.' },
  modern: { name: 'Modern', note: 'The system sans throughout.' },
  mono: { name: 'Typewriter', note: 'Monospaced, like pages from a machine.' },
};

export const facesFor = (font: FontName | undefined): Faces => FACES[font ?? 'classic'] ?? FACES.classic;
