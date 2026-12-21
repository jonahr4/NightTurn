// The web has no recogniser. The browser preview of the app (EXPO_PUBLIC_OCR_PREVIEW=1, used
// for screenshots) replays real Apple Vision output for rendered pages, in order: a full page,
// a chapter opening (refused as light), then two more full pages.
import type { PageReader } from './ocr';
import type { OcrLine } from './words';

const PREVIEW = process.env.EXPO_PUBLIC_OCR_PREVIEW === '1';

export function pageReader(): PageReader | null {
  if (!PREVIEW) return null;
  const pages: { lines: OcrLine[] }[] = [
    require('../tests/fixtures/ocr/paperback.json'),
    require('../tests/fixtures/ocr/chapter.json'),
    require('../tests/fixtures/ocr/dense.json'),
    require('../tests/fixtures/ocr/photo-tilted.json'),
  ];
  let next = 0;
  // About as long as Vision takes on a phone photo, so the scanning bar is seen as on a device.
  return { read: async () => (await new Promise((ok) => setTimeout(ok, 2500)), pages[next++ % pages.length].lines) };
}

export function removePhoto() {}

export const canMeasure = () => PREVIEW;
