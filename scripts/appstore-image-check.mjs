// Checks every App Store screenshot on disk: exact pixel size for its slot, 8-bit RGB, no alpha, and all seven
// frames present for every size, and nothing left over from another look.   npm run appstore:check-images
// Sizes: Apple's screenshot specifications, read Dec 24, 2026 (see appstore/package/README.md).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const shots = join(import.meta.dirname, '..', 'appstore', 'package', 'screenshots');
const FRAMES = ['01-timer', '02-finish', '03-discover', '04-tonight', '05-months', '06-sessions', '07-faster'];
const SIZES = {
  'iphone-6.3': [1206, 2622],
  'iphone-6.9': [1320, 2868],
  'ipad-13': [2064, 2752],
  'iphone-duo-inner': [2007, 2853],
  'iphone-duo-outer': [1398, 2034],
};

const problems = [];
const seen = {};
/** PNG header facts, and whether any transparency chunk is present. */
function read(file) {
  const png = readFileSync(file);
  if (png.toString('latin1', 1, 4) !== 'PNG') return null;
  let at = 8;
  let trns = false;
  while (at < png.length) {
    const type = png.toString('latin1', at + 4, at + 8);
    if (type === 'tRNS') trns = true;
    at += 12 + png.readUInt32BE(at);
  }
  return { w: png.readUInt32BE(16), h: png.readUInt32BE(20), depth: png[24], colour: png[25], trns };
}

const looks = readdirSync(shots).filter((f) => !f.startsWith('.'));
if (looks.join() !== 'paper') problems.push(`screenshots/ should hold only paper, found: ${looks.join(', ')}`);
for (const [size, [w, h]] of Object.entries(SIZES)) {
  const dir = join(shots, 'paper', size);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => !f.startsWith('.')).sort() : [];
  const want = FRAMES.map((f) => `${f}.png`);
  if (files.join() !== want.join()) problems.push(`${size}: expected ${want.length} frames, found: ${files.join(', ') || 'none'}`);
  for (const f of files) {
    const p = read(join(dir, f));
    const ok = p && p.w === w && p.h === h && p.depth === 8 && p.colour === 2 && !p.trns;
    if (ok) seen[size] = (seen[size] ?? 0) + 1;
    else problems.push(`${size}/${f}: ${JSON.stringify(p)}, wanted ${w}x${h}, 8-bit RGB, no alpha`);
  }
}

for (const [size, [w, h]] of Object.entries(SIZES)) console.log(`${size.padEnd(18)} ${w}x${h}  ${seen[size] ?? 0} ok`);
if (problems.length) {
  console.error(`\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`${Object.values(seen).reduce((a, b) => a + b, 0)} screenshots: exact size, RGB, no alpha`);
