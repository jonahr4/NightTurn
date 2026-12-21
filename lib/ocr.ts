// The scan flow without the camera or the recogniser: both come in through PageReader and a
// delete function, so this runs in tests. The platform reader is in lib/reader.
import { countPage, judgePage, type OcrLine, type PageCount, type Verdict } from './words';

export type PageReader = { read(uri: string): Promise<OcrLine[]> };

/** Read one photographed page, count and judge it, and always delete the photo. */
export async function measurePage(reader: PageReader, uri: string, book: { title?: string; author?: string }, accepted: number[], remove: (uri: string) => void): Promise<{ count: PageCount; verdict: Verdict }> {
  let lines: OcrLine[];
  try {
    lines = await reader.read(uri);
  } finally {
    try {
      remove(uri);
    } catch {
      // Already gone, or in a cache the system clears: the count still stands.
    }
  }
  const count = countPage(lines, book);
  return { count, verdict: judgePage(count, accepted) };
}

/** Pages to suggest: early, middle and late, clear of the front and back matter. */
export function samplePages(total: number): [number, number, number] | null {
  if (!total || total < 3) return null;
  const at = (f: number) => Math.min(total, Math.max(1, Math.round(total * f)));
  const pages: [number, number, number] = [at(0.15), at(0.5), at(0.85)];
  return new Set(pages).size === 3 ? pages : null;
}
