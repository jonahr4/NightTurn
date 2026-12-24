// App Store package (Dec 24 refresh): four screenshot sets (paper, Lamplight, callout, overlay), the product
// page header, search and universal art, and an app preview mockup, all drawn from the real app showing a demo
// library of popular books. Draft only; nothing here is uploaded anywhere.
//
//   node scripts/appstore-seed.mjs                (only after changing the demo library)
//   npm run appstore:package                      capture the app, then build everything
//   npm run appstore:package -- --compose         rebuild from appstore/package/raw/ without recapturing
//   npm run appstore:package -- --compose --set paper   one set only (also: lamplight, callout, overlay)
//   npm run appstore:package -- --video-only      recapture only the preview footage
//   npm run appstore:package -- --size ipad-13,iphone-duo-inner   only these sizes (names in SIZES); leaves the
//                                                 other sizes, the banners and the preview mockup alone
//
// Every word on the images is in SHOTS, BANNER and SCENES below; the order of the frames is the order of
// SHOTS. Change a line and run with --compose. Output: appstore/package/ (see its README).
//
// Capture (scripts/appstore-capture.mjs): the real app as a web build in headless Chrome, with the demo library
// from appstore/package/seed/ standing in for the bundled seed, the clock pinned to Thursday Dec 10, 2026 at
// 9:41 PM, and the app's catalogue requests answered from a local cache. Covers are what the app itself picks
// (Apple Books artwork first). The only thing done by hand in the throwaway browser is starting the timer and
// tapping Lap twice for the timer frame.
//
// The preview video is a MOCKUP made from these browser captures. A real App Store preview has to be recorded on
// a device; see appstore/package/preview/README.md.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { appBrowser, browser, FOOT, root, serifFile, serveWithDemo, sleep, STATUS } from './appstore-capture.mjs';

const APP_NAME = 'NightTurn';
const TAGLINE = 'Read faster. Read more.';
const TAGLINE_LONG = 'A reading timer that shows you getting faster';

const base = join(root, 'appstore', 'package');
const rawDir = join(base, 'raw');
const composeOnly = process.argv.includes('--compose');
const onlySet = process.argv.includes('--set') ? process.argv[process.argv.indexOf('--set') + 1] : null;
const onlySizes = process.argv.includes('--size') ? process.argv[process.argv.indexOf('--size') + 1].split(',') : null;
const PORT = 8136;
const CLOCK = '2026-12-10T21:41:00-05:00';
const STATUS_TIME = '9:41';
const STATUS_DATE = 'Thu Dec 10';
// Apple requires "iPhone with Dynamic Island (medium display)" (1206 x 2622 is one accepted size); the large
// display set (1320 x 2868) is optional. See RESEARCH.md.
const SIZES = [
  { name: 'iphone-6.3', width: 402, height: 874 },
  { name: 'iphone-6.9', width: 440, height: 956 },
  // iPad 13" display: 2064 x 2752, required because the app runs on iPad. The app keeps its 640 pt column.
  { name: 'ipad-13', label: 'iPad 13"', width: 1032, height: 1376, scale: 2, wide: true, device: 'ipad', status: 32, foot: 20, corner: 30, bezel: 26 },
  // iPhone Duo, open and upright: 2007 x 2853. The inner camera is hidden when it is off, so there is no island.
  { name: 'iphone-duo-inner', label: 'iPhone Duo, inner', width: 669, height: 951, wide: true, device: 'duo', status: 44, foot: 24, corner: 48, bezel: 11 },
  // iPhone Duo's outer display slot: 1398 x 2034. The picture is this size, but the device on it is the Duo held
  // open (the inner captures): closed, iOS moves the bars to the side, which the web preview cannot show.
  { name: 'iphone-duo-outer', label: 'iPhone Duo, outer', width: 466, height: 678, wide: true, shows: 'iphone-duo-inner' },
];
if (onlySizes) for (const n of onlySizes) if (!SIZES.some((s) => s.name === n)) throw new Error(`No size called ${n}`);
const picked = (size) => !onlySizes || onlySizes.includes(size.name);
/** The size whose screen is captured and drawn for `size` (itself, except for the Duo's outer slot). */
const deviceOf = (size) => (size.shows ? SIZES.find((s) => s.name === size.shows) : size);
const statusOf = (size) => size.status ?? STATUS;
const footOf = (size) => size.foot ?? FOOT;
const MIN = 60_000;
const C = { bg: '#151310', deep: '#0E0C0A', raised: '#2A2621', ink: '#F6F0E2', dim: '#ADA392', accent: '#E9912D', paper: '#F3EDE1', paperInk: '#221D16', paperDim: '#6B6152', paperAccent: '#B9600E' };

// The shipped icon (D5 moon at 10 degrees), appstore/icon/crescent-final.svg.
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#151310"/><path d="M725.3 567.5C661.0 678.2 522.7 721.1 407.1 666.3C291.5 611.4 237.2 477.1 282.3 357.4C327.4 237.6 456.7 172.4 579.8 207.4C537.2 272.1 529.1 353.7 558.2 425.6C587.2 497.4 649.7 550.5 725.3 567.5Z" fill="#E9912D"/><path d="M512.0 536.0C392.3 497.2 272.6 462.0 170.0 462.0L170.0 750.0C272.6 750.0 392.3 785.2 512.0 824.0Z" fill="#151310"/><path d="M512.0 536.0C631.7 497.2 751.4 462.0 854.0 462.0L854.0 750.0C751.4 750.0 631.7 785.2 512.0 824.0Z" fill="#151310"/><path d="M499.0 560.0C394.4 526.0 289.7 494.0 200.0 494.0L200.0 732.0C289.7 732.0 394.4 764.0 499.0 798.0Z" fill="#F6F0E2"/><path d="M525.0 560.0C629.6 526.0 734.3 494.0 824.0 494.0L824.0 732.0C734.3 732.0 629.6 764.0 525.0 798.0Z" fill="#F6F0E2"/></svg>`;

// ---- the screenshot set, in store order. `eyebrow` names the feature, `headline` says the benefit (two lines),
// `sub` is one supporting line. `spot` is the part of the real screen that backs the headline: from the line with
// text `from` to the line with text `to` (the `toNth` match at or after it), padded. Nothing is outlined or dimmed
// around it (Jonah, Dec 24: no highlights); the callout set lifts it out and the overlay set crops to it. Numbers in the copy are never typed here: they are on the captured screen.
const SHOTS = [
  {
    file: '01-timer',
    eyebrow: null, // the first frame opens straight on the headline: no logo, no label (Jonah, Dec 24)
    headline: ['Know your real', 'reading speed'],
    sub: 'Time every ten pages and see each split.',
    spot: null,
    capture: async (p) => p.advance(7 * MIN + 12_000), // the timer was started with two laps beforehand
  },
  {
    file: '02-finish',
    eyebrow: 'Goals',
    headline: ['Read more books', 'every year'],
    sub: 'A spine for every book of your goal. Fill the shelf.',
    spot: { from: '2026 shelf', to: 'to go in', wide: true },
    capture: async (p) => p.open('/progress?view=books', 'books in 2026'),
  },
  {
    file: '03-discover',
    eyebrow: 'Discover',
    headline: ['Find your', 'next great book'],
    sub: 'Popular this week, your series, authors you love.',
    spot: null,
    capture: async (p) => { await p.open('/discover', 'Popular right now'); await sleep(45_000); }, // let the default covers arrive
  },
  {
    file: '04-tonight',
    eyebrow: 'Tonight',
    headline: ['Build a nightly', 'reading streak'],
    sub: 'Your book, your pages and your streak, one tap from reading.',
    spot: { from: 'Pages today', to: 'keep your streak', padTop: 64, wideCanvas: { padTop: 42 } },
    // The taller screens (iPad, Duo) also show the backup reminder, which says "on this phone": Not now, as a reader would.
    capture: async (p, size) => { await p.open('/', 'Nights in a row'); if (size.wide) { await p.scrollTo('Keep a copy of your reading', 200); await p.tap('not now'); await p.open('/', 'Nights in a row'); } },
  },
  {
    file: '05-months',
    eyebrow: 'Month by month',
    headline: ['Get quicker', 'every month'],
    sub: 'Pages a minute, month after month.',
    spot: { from: 'than November', to: 'Dec', toNth: 1 },
    capture: async (p) => { await p.open('/progress?view=speed', 'Records'); await p.scrollTo('than November', 28); },
  },
  {
    file: '06-sessions',
    eyebrow: 'Every session',
    headline: ['Every night', 'against your best'],
    sub: 'Each session on one chart, with your records.',
    spot: { from: 'Your latest session', to: 'Best of its' },
    capture: async (p) => { await p.open('/progress?view=speed', 'Records'); await p.scrollTo('Your latest session', 40); },
  },
  {
    file: '07-faster',
    eyebrow: 'Speed',
    headline: ['Watch yourself', 'read faster'],
    sub: 'Your first sessions in a book against your latest.',
    spot: { from: 'Your last', to: 'for 10 pages', toNth: 1, padBottom: 16, wideCanvas: { padBottom: 26 } },
    capture: async (p) => p.open('/progress?view=speed', 'Records'),
  },
];

// ---- capture

async function startTimerWithLaps(p) {
  await p.open('/', 'Start reading');
  await p.tap('start reading');
  await p.see('Start the clock');
  await p.tap('start the clock');
  await p.see('Stop and log');
  for (const ms of [6 * MIN + 41_000, 6 * MIN + 18_000]) {
    await p.advance(ms);
    await p.tap('lap. tap');
  }
  await sleep(5500); // let the lap toast clear
}

/** The app looks each book's default cover up once (Apple Books first), about one every three seconds. Visit both
 * shelves and wait, so every screen after this shows the cover the app settles on, not the stand-in before it. */
async function warmCovers(p) {
  await p.open('/books', 'Last read');
  await p.covers(30_000);
  await sleep(15_000);
  await p.tap('read');
  const { books } = JSON.parse(readFileSync(join(base, 'seed', 'library.json'), 'utf8'));
  await sleep(books.length * 3_500); // the whole queue, at the app's own pace
  await p.covers(90_000);
}

async function captureStills() {
  const spotsFile = join(rawDir, 'spots.json');
  const spots = onlySizes && existsSync(spotsFile) ? JSON.parse(readFileSync(spotsFile, 'utf8')) : {};
  for (const size of SIZES.filter((s) => picked(s) && !s.shows)) {
    const p = await appBrowser(size, { port: PORT, clock: CLOCK });
    spots[size.name] = {};
    try {
      mkdirSync(join(rawDir, size.name), { recursive: true });
      // Warm the default covers: the app looks each book up once, about one every three seconds.
      await warmCovers(p);
      // The timer goes last: while a session runs, the app opens on it.
      for (const shot of [...SHOTS.slice(1), SHOTS[0]]) {
        if (shot.file === '01-timer') await startTimerWithLaps(p);
        await shot.capture(p, size);
        await p.covers();
        await p.settle();
        spots[size.name][shot.file] = shot.spot ? await p.box(shot.spot) : null;
        writeFileSync(join(rawDir, size.name, `${shot.file}.png`), await p.b.shot());
        console.log(`captured ${size.name}/${shot.file}`, !shot.spot || spots[size.name][shot.file] ? '' : '(spot text not on screen)');
      }
    } finally {
      await p.b.close();
    }
  }
  writeFileSync(spotsFile, JSON.stringify(spots, null, 1) + '\n');
}

// Preview footage: real screens, each held for some 30 fps frames.
const VIDEO_SIZE = SIZES[0];
async function captureVideo() {
  const dir = join(rawDir, 'video');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const seq = [];
  let n = 0;
  const p = await appBrowser(VIDEO_SIZE, { port: PORT, clock: CLOCK });
  const grab = async (scene, hold) => {
    const file = `${String(n++).padStart(3, '0')}.png`;
    writeFileSync(join(dir, file), await p.b.shot());
    seq.push({ file, hold, scene });
  };
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const glide = async (scene, anchor, from, to, steps) => {
    for (let i = 1; i <= steps; i++) {
      await p.scrollSet(anchor, from + (to - from) * ease(i / steps));
      await sleep(120);
      await grab(scene, 2);
    }
  };
  try {
    await warmCovers(p);
    // Speed: the then-and-now, gliding down to the months chart.
    await p.open('/progress?view=speed', 'Records');
    await p.settle();
    await grab('faster', 50);
    const to = await p.scrollTarget('than November', 28);
    await glide('months', 'Records', 0, to, 40);
    await grab('months', 45);
    // The year shelf.
    await p.open('/progress?view=books', 'books in 2026');
    await p.settle();
    await grab('finish', 60);
    // Tonight, before Discover (whose shelves queue many cover lookups).
    await p.open('/', 'Nights in a row');
    await p.covers();
    await sleep(8_000);
    await p.settle();
    await grab('tonight', 55);
    // Discover, gliding past the shelves.
    await p.open('/discover', 'Popular right now');
    await sleep(45_000);
    await p.covers();
    await p.settle();
    await grab('discover', 30);
    const shelf = await p.scrollTarget('Authors you like', 12);
    await glide('discover', 'Popular right now', 0, shelf, 36);
    await grab('discover', 40);
    // The timer is captured last (a running timer takes over the app) and moved to the front below.
    await startTimerWithLaps(p);
    await p.advance(7 * MIN + 6_000);
    await p.settle();
    for (let s = 0; s < 6; s++) {
      await grab('timer', 30);
      await p.b.run('__advance(1000)');
      await sleep(350);
    }
  } finally {
    await p.b.close();
  }
  const order = ['timer', 'finish', 'discover', 'tonight', 'faster', 'months']; // the screenshots' order
  seq.sort((x, y) => order.indexOf(x.scene) - order.indexOf(y.scene));
  writeFileSync(join(dir, 'sequence.json'), JSON.stringify(seq, null, 1) + '\n');
}

// ---- composition

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

// Signal, Wi-Fi and battery, in a 68 x 13 box.
const STATUS_ICONS = `<rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
<path d="M31 12l-2.6-3.1a4 4 0 0 1 5.2 0zM26.2 6.4a7.4 7.4 0 0 1 9.6 0l-1.4 1.7a5.2 5.2 0 0 0-6.8 0zM23.6 3.3a11.4 11.4 0 0 1 14.8 0L37 5a9.2 9.2 0 0 0-12 0z"/>
<rect x="42" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="#F6F0E2" stroke-opacity=".45"/><rect x="44" y="2.5" width="16" height="8" rx="2"/><rect x="66" y="4.5" width="1.6" height="4" rx=".8" fill-opacity=".5"/>`;

/** Status bar and home indicator drawn over a captured screen, in final pixels (`pt` = 1 point). */
function chrome(pt, size = SIZES[0]) {
  if (size.device) {
    // iPad and the open Duo: no island. iPad shows the date by the time, and Wi-Fi and battery only.
    const h = statusOf(size), ipad = size.device === 'ipad', side = ipad ? 26 : 34, font = ipad ? 14 : 16;
    const x0 = ipad ? 22 : 0;
    return `<div class="status" style="height:${h * pt}px;font:600 ${font * pt}px/${h * pt}px -apple-system,system-ui"><span class="time" style="left:${side * pt}px;top:${3 * pt}px;white-space:nowrap">${STATUS_TIME}${ipad ? `<span style="margin-left:${9 * pt}px">${STATUS_DATE}</span>` : ''}</span>
<svg viewBox="${x0} 0 ${68 - x0} 13" style="right:${side * pt}px;top:${(h / 2 - 6.5 + 3) * pt}px;width:${(68 - x0) * pt}px;height:${13 * pt}px">${STATUS_ICONS}</svg></div>
<div class="home" style="bottom:${7 * pt}px;width:${(ipad ? 280 : 180) * pt}px;margin-left:${(ipad ? -140 : -90) * pt}px;height:${5 * pt}px;border-radius:${3 * pt}px"></div>`;
  }
  return `<div class="status" style="height:${62 * pt}px;font:600 ${17 * pt}px/${62 * pt}px -apple-system,system-ui"><span class="time" style="left:${30 * pt}px;width:${80 * pt}px;top:${2 * pt}px">${STATUS_TIME}</span>
<span class="island" style="top:${14 * pt}px;width:${125 * pt}px;height:${37 * pt}px;margin-left:${-62.5 * pt}px;border-radius:${19 * pt}px"></span>
<svg viewBox="0 0 68 13" style="right:${32 * pt}px;top:${26 * pt}px;width:${68 * pt}px;height:${13 * pt}px">${STATUS_ICONS}</svg></div>
<div class="home" style="bottom:${8 * pt}px;width:${140 * pt}px;margin-left:${-70 * pt}px;height:${5 * pt}px;border-radius:${3 * pt}px"></div>`;
}

/** The padded box for a spot, in capture points, or null. */
function spotBox(size, spot) {
  if (!spot) return null;
  const pad = 10;
  if (spot.wide) { spot = { ...spot, left: 0, right: size.width }; } // the whole row, edge to edge
  const x = Math.max(6, spot.left - pad);
  const y = spot.top - pad - (spot.padTop ?? 0);
  const w = Math.min(size.width - 6, spot.right + pad) - x;
  const h = spot.bottom - spot.top + pad + (spot.padTop ?? 0) + (spot.padBottom ?? pad);
  return { x, y, w, h };
}

/** The phone screen (capture `raw` with status bar), `screenW` final pixels wide, shown as the app draws it. */
function screen(size, raw, screenW) {
  const pt = screenW / size.width;
  return { pt, height: size.height * pt, html: `<div class="screen" style="width:${screenW}px;height:${size.height * pt}px;border-radius:${(size.corner ?? 55) * pt}px"><img src="${pathToFileURL(raw)}" style="top:${statusOf(size) * pt}px;height:${(size.height - statusOf(size) - footOf(size)) * pt}px">${chrome(pt, size)}</div>` };
}

/** A modern phone (or iPad, or open Duo): dark bezel with a fine metal edge, around `screen`. */
function phone(size, raw, screenW) {
  const s = screen(size, raw, screenW);
  const bezel = (size.bezel ?? 11) * s.pt;
  const radius = (size.corner ?? 55) * s.pt + bezel;
  return {
    width: screenW + bezel * 2,
    height: s.height + bezel * 2,
    pt: s.pt,
    bezel,
    radius,
    html: `<div class="phone" style="padding:${bezel}px;border-radius:${radius}px;box-shadow:inset 0 0 0 ${1.2 * s.pt}px #6A6056, inset 0 0 0 ${3 * s.pt}px #1B1815">${s.html}</div>`,
  };
}

const BASE_CSS = `.phone{position:relative;box-sizing:content-box;background:#060504}
.screen{position:relative;overflow:hidden;background:${C.bg}}
.screen img{position:absolute;left:0;width:100%}
.status{position:absolute;inset:0 0 auto 0;color:${C.ink}}
.time{position:absolute;text-align:center}
.island{position:absolute;left:50%;background:#000}
.status svg{position:absolute;fill:${C.ink}}
.home{position:absolute;left:50%;background:${C.ink}}
.lockup{display:flex;align-items:center}
.lockup svg{width:100%;height:100%;display:block}`;

function page(W, H, bg, body, css) {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:NY;src:url(${pathToFileURL(serifFile)});font-weight:100 900}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${bg}}
${BASE_CSS}
${css}
</style>${body}`;
}

/** Lamp light. Frames 1-3 show side by side in search results, so their glow runs on across the three. */
function lamp(i, W, H, rgb = '233,145,45', k = 1) {
  const strip = Math.floor(i / 3) * 3;
  const x0 = (i - strip) * W;
  const lights = i < 3
    ? [[0.7, 0.24, 0.9, 0.2], [1.6, 0.3, 0.85, 0.15], [2.5, 0.24, 0.85, 0.15]]
    : [[0.5, 0.26, 0.85, 0.15], [1.5, 0.3, 0.85, 0.14], [2.5, 0.26, 0.85, 0.15]];
  return lights.map(([x, y, r, a]) => `radial-gradient(circle at ${x * W - x0}px ${y * H}px, rgba(${rgb},${a * k}) 0, rgba(${rgb},${a * k * 0.3}) ${r * W * 0.4}px, rgba(${rgb},0) ${r * W}px)`).join(',');
}

const raws = (size, f) => join(rawDir, deviceOf(size).name, `${f}.png`);

/** The app's own column, with a little air: all there is to see on a screen wider than this. */
const COLUMN = 680;

/**
 * Where things go on one canvas. Phones: the words take the top 700 units and the phone runs off the bottom.
 * Wide canvases (iPad, Duo) are much less tall for their width, so the headline takes one line instead of two,
 * the words move up, and the device gets the height that frees.
 */
function layout(size) {
  const W = size.width * (size.scale ?? 3), H = size.height * (size.scale ?? 3);
  if (!size.wide) { const u = W / 1206; return { W, H, u, left: 96 * u, text: 170 * u, stage: 700 * u, hero: 750 * u, drop: 190 * u, device: 0.78 }; }
  const u = W / 1474;
  return { W, H, u, left: 96 * u, text: 118 * u, stage: 462 * u, hero: 430 * u, drop: 170 * u, device: 0.88 };
}

/** The hero's two phones: the timer in front, Discover's shelves of covers behind it. Flat, no tilt. */
function heroPhones(size, W, u, top, shadow) {
  const { drop } = layout(size);
  size = deviceOf(size);
  const back = phone(size, raws(size, '03-discover'), W * 0.57);
  const front = phone(size, raws(size, '01-timer'), W * 0.64);
  return `<div class="ph" style="position:absolute;left:${20 * u}px;top:${top + drop}px">${back.html}</div>
<div class="ph" style="position:absolute;right:${20 * u}px;top:${top}px">${front.html}</div>
<style>.ph .phone{box-shadow:inset 0 0 0 ${1.2 * front.pt}px #6A6056, inset 0 0 0 ${3 * front.pt}px #1B1815, ${shadow}}</style>`;
}

/** Text block: the eyebrow (not on the hero), then headline and line. */
function words(shot, hero, u, ink, dim, accent, { center = false, oneLine = false } = {}) {
  const head = shot.eyebrow ? `<div style="font:600 ${34 * u}px/1 -apple-system,system-ui;letter-spacing:.16em;text-transform:uppercase;color:${accent};margin-bottom:${32 * u}px">${esc(shot.eyebrow)}</div>` : '';
  return `${head}<h1 style="margin:0;font:500 ${(oneLine ? 90 : hero ? 112 : 100) * u}px/1.06 NY,serif;color:${ink};letter-spacing:-0.018em">${(oneLine ? [shot.headline.join(' ')] : shot.headline).map((l) => `<b style="display:block;font-weight:500;white-space:nowrap">${esc(l)}</b>`).join('')}</h1>
<p style="margin:${28 * u}px 0 0;font:400 ${37 * u}px/1.35 -apple-system,system-ui;color:${dim};max-width:${1000 * u}px;${center ? 'margin-left:auto;margin-right:auto' : ''}">${esc(shot.sub)}</p>`;
}

// ---- the four sets

/** Lamplight: dark, upright phone, one warm glow across frames 1-3. */
function lamplight(size, shot, i) {
  const { W, H, u, left, text: textTop, stage: stageTop, hero: heroTop, device } = layout(size);
  const hero = i === 0;
  const text = `<div style="position:absolute;left:${left}px;right:${80 * u}px;top:${textTop}px">${words(shot, hero, u, C.ink, C.dim, C.accent, { oneLine: size.wide })}</div>`;
  const shadow = `0 ${40 * u}px ${120 * u}px rgba(0,0,0,.7)`;
  let stage;
  if (hero) stage = heroPhones(size, W, u, heroTop, shadow);
  else {
    const ph = phone(deviceOf(size), raws(size, shot.file), W * device);
    stage = `<div style="position:absolute;left:0;right:0;top:${stageTop}px;display:flex;justify-content:center"><div style="border-radius:${ph.radius}px;box-shadow:${shadow}">${ph.html}</div></div>`;
  }
  return page(W, H, C.bg, `${text}${stage}`, `body{background-image:${lamp(i, W, H)}}`);
}

/** Paper (the shipping set): cream paper and dark ink, the dark phone upright on it with a soft warm shadow. */
function paper(size, shot, i) {
  const { W, H, u, left, text: textTop, stage: stageTop, hero: heroTop, device } = layout(size);
  const hero = i === 0;
  const text = `<div style="position:absolute;left:${left}px;right:${80 * u}px;top:${textTop}px">${words(shot, hero, u, C.paperInk, C.paperDim, C.paperAccent, { oneLine: size.wide })}</div>`;
  const shadow = `0 ${50 * u}px ${110 * u}px rgba(70,45,20,.32), 0 ${12 * u}px ${28 * u}px rgba(70,45,20,.22)`;
  let stage;
  if (hero) stage = heroPhones(size, W, u, heroTop, shadow);
  else {
    const ph = phone(deviceOf(size), raws(size, shot.file), W * device);
    stage = `<div style="position:absolute;left:0;right:0;top:${stageTop}px;display:flex;justify-content:center"><div style="border-radius:${ph.radius}px;box-shadow:${shadow}">${ph.html}</div></div>`;
  }
  const grain = `radial-gradient(circle at 20% 10%, rgba(255,255,255,.55), rgba(255,255,255,0) 55%), radial-gradient(circle at 90% 80%, rgba(185,96,14,.08), rgba(185,96,14,0) 60%)`;
  return page(W, H, C.paper, `${text}${stage}`, `body{background-image:${grain}}`);
}

/** Callout: the proof lifted out of the screen, larger, floating over a quieter phone. No tilt. */
function callout(size, shot, i, spot) {
  const { W, H, u, left, text: textTop, stage: stageTop, hero: heroTop, device } = layout(size);
  const hero = i === 0;
  const text = `<div style="position:absolute;left:${left}px;right:${80 * u}px;top:${textTop}px">${words(shot, hero, u, C.ink, C.dim, C.accent, { oneLine: size.wide })}</div>`;
  const shadow = `0 ${40 * u}px ${120 * u}px rgba(0,0,0,.7)`;
  if (hero || !spot) {
    const stage = hero
      ? heroPhones(size, W, u, heroTop, shadow)
      : (() => { const ph = phone(deviceOf(size), raws(size, shot.file), W * (size.wide ? device : 0.8)); return `<div style="position:absolute;left:0;right:0;top:${stageTop}px;display:flex;justify-content:center"><div style="border-radius:${ph.radius}px;box-shadow:${shadow}">${ph.html}</div></div>`; })();
    return page(W, H, C.bg, `${text}${stage}`, `body{background-image:${lamp(i, W, H, '233,145,45', 0.7)}}`);
  }
  const top = stageTop;
  const ph = phone(deviceOf(size), raws(size, shot.file), W * (size.wide ? device : 0.8));
  const dev = deviceOf(size);
  const box = spotBox(dev, spot);
  const seen = Math.min(dev.width, COLUMN); // the lifted part is as wide as the app's column
  const scale = (W * 0.8 * 1.13) / (seen * ph.pt);
  const lw = seen * ph.pt * scale, lh = box.h * ph.pt * scale;
  const screenTop = top + ph.bezel; // capture y = -status lands here
  const cy = Math.max(screenTop + (statusOf(dev) + box.y + box.h / 2) * ph.pt, size.wide ? top + lh / 2 : 0);
  const lift = `<div style="position:absolute;left:${(W - lw) / 2}px;top:${cy - lh / 2}px;width:${lw}px;height:${lh}px;overflow:hidden;border-radius:${26 * u}px;background:${C.bg};
box-shadow:0 0 0 ${2 * u}px rgba(246,240,226,.08), 0 ${50 * u}px ${110 * u}px rgba(0,0,0,.8), 0 ${10 * u}px ${24 * u}px rgba(0,0,0,.5)">
<img src="${pathToFileURL(raws(size, shot.file))}" style="position:absolute;left:${(-(dev.width - seen) / 2) * ph.pt * scale}px;width:${dev.width * ph.pt * scale}px;top:${-box.y * ph.pt * scale}px"></div>`;
  const stage = `<div style="position:absolute;left:0;right:0;top:${top}px;display:flex;justify-content:center"><div style="border-radius:${ph.radius}px;box-shadow:${shadow};filter:brightness(.55) saturate(.8)">${ph.html}</div></div>`;
  return page(W, H, C.bg, `${text}${stage}${lift}`, `body{background-image:${lamp(i, W, H, '233,145,45', 0.7)}}`);
}

/**
 * Overlay: no device. The real screen runs edge to edge below the words, cropped to the part that backs the
 * headline (the app's own header is left out), with a short fade where it meets the words.
 */
function overlay(size, shot, i, spot) {
  const { W, H, u, left, text: textTop, stage: stageTop, hero: heroTop, device } = layout(size);
  const hero = i === 0;
  const dev = deviceOf(size);
  const seen = Math.min(dev.width, COLUMN); // edge to edge means the app's column, not the empty page beside it
  const pt = W / seen;
  const top = hero ? heroTop : stageTop; // where the screen starts
  const room = (H - top) / pt; // points of screen that fit below
  const content = dev.height - statusOf(dev) - footOf(dev);
  const box = spotBox(dev, spot);
  const text = `<div style="position:absolute;left:${left}px;right:${80 * u}px;top:${textTop}px">${words(shot, hero, u, C.ink, C.dim, C.accent, { oneLine: size.wide })}</div>`;
  if (!box) {
    // Nothing singled out (the hero, Discover): the whole screen, below its header, as one card.
    const head = 50; // the app's masthead row, left out
    const k = Math.min(W * 0.86 / dev.width, (H - top - 60 * u) / (content - head));
    const cw = dev.width * k, ch = (content - head) * k;
    const card = `<div style="position:absolute;left:${(W - cw) / 2}px;top:${top}px;width:${cw}px;height:${ch}px;overflow:hidden;border-radius:${40 * u}px;box-shadow:0 0 0 ${2 * u}px rgba(246,240,226,.08), 0 ${40 * u}px ${120 * u}px rgba(0,0,0,.7)">
<img src="${pathToFileURL(raws(size, shot.file))}" style="position:absolute;left:0;top:${-head * k}px;width:${cw}px;height:${content * k}px"></div>`;
    return page(W, H, C.bg, `${card}${text}`, `body{background-image:${lamp(i, W, H, '233,145,45', 0.6)}}`);
  }
  const crop = Math.max(0, Math.min(content - room, box.y - (size.wide ? 24 : 4))); // wide canvases enlarge less, so the fade below covers more points
  const shotHtml = `<div style="position:absolute;left:0;top:${top}px;width:${W}px;height:${H - top}px;overflow:hidden">
<img src="${pathToFileURL(raws(size, shot.file))}" style="position:absolute;left:${(-(dev.width - seen) / 2) * pt}px;top:${-crop * pt}px;width:${dev.width * pt}px;height:${content * pt}px">
<div style="position:absolute;left:0;right:0;top:0;height:${(size.shows ? 100 : 70) * u}px;background:linear-gradient(${C.bg} ${size.wide ? 74 : 40}%, rgba(21,19,16,0))"></div></div>`;
  return page(W, H, C.bg, `${shotHtml}${text}`, `body{background-image:${lamp(i, W, H, '233,145,45', 0.6)}}`);
}

const SETS = {
  paper: { title: 'Paper (the shipping set)', idea: 'Cream paper and dark ink with the dark phone upright on it. Stands apart from dark store pages.', frame: paper },
  lamplight: { title: 'Lamplight', idea: 'Dark, upright phone. One warm glow runs across frames 1 to 3, which show side by side in search.', frame: lamplight },
  callout: { title: 'Callout', idea: 'The proof lifted out of the screen, larger, floating over a dimmed phone. Leads hardest with the numbers.', frame: callout },
  overlay: { title: 'Overlay', idea: 'No device: the real screen runs edge to edge under the words, cropped to the part that backs the headline.', frame: overlay },
};

// ---- banners: product page header (21:9), search results (3:2), universal (one asset for both)

const BANNER = { name: APP_NAME, line: TAGLINE, sub: TAGLINE_LONG };

/** The phones on the banners are their own captures (raw/banner/, Dec 24, first round), kept apart from the
 * screenshots' so the approved banners stay exactly as they are when the screenshots are captured again. */
const bannerRaw = (f) => join(rawDir, 'banner', `${f}.png`);

function banner(kind) {
  // Sizes and art safe areas from Apple's creative asset specifications; see RESEARCH.md.
  const spec = {
    header: { W: 3840, H: 1646, safe: { x: 1097, y: 493, w: 1646, h: 661 } },
    universal: { W: 5244, H: 2950, safe: { x: 1921, y: 660, w: 1402, h: 962 } },
    search: { W: 3840, H: 2560, safe: { x: 836, y: 765, w: 2168, h: 1030 } },
  }[kind];
  const { W, H, safe } = spec;
  const size = SIZES[0];
  const s = safe.h / 661;
  let phones = '';
  let text = '';
  const shadow = (k) => `0 ${40 * k}px ${120 * k}px rgba(0,0,0,.75)`;
  if (kind === 'search') {
    // Everything inside the safe area: name on the left, three phones on the right.
    const pw = safe.h * 0.43;
    const shots = ['faster', 'timer', 'discover'];
    const mid = safe.x + safe.w * 0.7;
    phones = shots.map((f, k) => {
      const ph = phone(size, bannerRaw(f), pw);
      const left = mid + (k - 1) * pw * 1.12 - ph.width / 2;
      const top = safe.y + (safe.h - ph.height) / 2 + (k === 1 ? -safe.h * 0.0 : safe.h * 0.045);
      return `<div style="position:absolute;left:${left}px;top:${top}px;z-index:${k === 1 ? 2 : 1};border-radius:${66 * ph.pt}px;box-shadow:${shadow(s)}">${ph.html}</div>`;
    }).join('');
    text = `<div class="words" style="left:${safe.x}px;top:${safe.y}px;width:${safe.w * 0.4}px;height:${safe.h}px">
<div class="icon" style="width:${130 * s}px;height:${130 * s}px;border-radius:${29 * s}px">${ICON_SVG}</div><div class="name" style="font-size:${100 * s}px;margin-top:${30 * s}px">${esc(BANNER.name)}</div><div class="tag" style="font-size:${50 * s}px;white-space:nowrap">${esc(BANNER.line)}</div></div>`;
  } else {
    // Wide canvases: the name in the safe area, phones flanking it (atmosphere that may crop on narrow screens).
    const pw = H * 0.4;
    const gap = W * 0.03;
    const left = [['discover', 2], ['faster', 1]];
    const right = [['tonight', 1], ['months', 2]];
    const place = (f, side, rank) => {
      const ph = phone(size, bannerRaw(f), pw);
      const x = side < 0 ? safe.x - gap - rank * (ph.width + gap * 0.7) + gap * 0.7 : safe.x + safe.w + gap + (rank - 1) * (ph.width + gap * 0.7);
      const y = H * (rank === 1 ? 0.18 : 0.3);
      return `<div style="position:absolute;left:${x}px;top:${y}px;border-radius:${66 * ph.pt}px;box-shadow:${shadow(s)};opacity:${rank === 1 ? 1 : 0.8}">${ph.html}</div>`;
    };
    phones = [...left.map(([f, r]) => place(f, -1, r)), ...right.map(([f, r]) => place(f, 1, r))].join('');
    text = `<div class="words" style="left:${safe.x}px;top:${safe.y}px;width:${safe.w}px;height:${safe.h}px;align-items:center;text-align:center">
<div class="icon" style="width:${170 * s}px;height:${170 * s}px;border-radius:${38 * s}px">${ICON_SVG}</div><div class="name" style="font-size:${150 * s}px;margin-top:${36 * s}px">${esc(BANNER.name)}</div><div class="tag" style="font-size:${64 * s}px">${esc(BANNER.line)}</div></div>`;
  }
  const cx = safe.x + safe.w / 2;
  const css = `body{background-image:radial-gradient(ellipse ${W * 0.42}px ${H * 0.6}px at ${cx}px ${safe.y + safe.h * 0.42}px, rgba(233,145,45,.24), rgba(233,145,45,.06) 55%, rgba(233,145,45,0)), linear-gradient(${C.deep}, ${C.bg})}
.words{position:absolute;display:flex;flex-direction:column;justify-content:center;color:${C.ink}}
.icon{overflow:hidden;box-shadow:0 0 0 ${3 * s}px rgba(246,240,226,.14), 0 ${20 * s}px ${60 * s}px rgba(0,0,0,.5)}
.icon svg{width:100%;height:100%;display:block}
.name{font:500 100px/1 NY,serif;letter-spacing:-0.015em}
.tag{font-family:-apple-system,system-ui;font-weight:400;color:${C.dim};margin-top:${24 * s}px;line-height:1.25}
${process.env.SHOW_SAFE ? `.safe{position:absolute;left:${safe.x}px;top:${safe.y}px;width:${safe.w}px;height:${safe.h}px;outline:6px dashed #4af;z-index:9}` : ''}`;
  return { W, H, html: page(W, H, C.deep, `${phones}${text}<div class="safe"></div>`, css) };
}

// ---- preview mockup

const SCENES = {
  timer: 'Time every ten pages',
  faster: 'Watch yourself read faster',
  months: 'Quicker every month',
  finish: 'Read more books every year',
  discover: 'Find your next great book',
  tonight: 'Keep your streak going',
};
const VW = 886, VH = 1920;
const tag = `.tag{position:absolute;right:24px;top:22px;padding:6px 12px;border-radius:8px;border:1.5px solid rgba(246,240,226,.35);font:600 17px -apple-system;letter-spacing:.12em;color:rgba(246,240,226,.6)}`;
function videoFrame(raw, scene) {
  const size = VIDEO_SIZE;
  const band = 300; // caption band above the screen: captions never sit over the app
  const pt = (VH - band - 40) / size.height;
  const sw = size.width * pt, sh = size.height * pt;
  const left = (VW - sw) / 2;
  const css = `body{background-image:radial-gradient(circle at 50% 0, rgba(233,145,45,.2), rgba(233,145,45,0) 700px)}
.full{position:absolute;left:${left}px;top:${band}px;width:${sw}px;height:${sh}px;overflow:hidden;border-radius:${46 * pt}px;background:${C.bg};box-shadow:0 0 0 2px #3A332B, 0 30px 80px rgba(0,0,0,.6)}
.full img{position:absolute;left:0;top:${STATUS * pt}px;width:100%;height:${(size.height - STATUS - FOOT) * pt}px}
.cap{position:absolute;left:60px;right:60px;top:70px;height:${band - 110}px;display:flex;align-items:center;justify-content:center;text-align:center;font:500 60px/1.12 NY,serif;color:${C.ink};letter-spacing:-0.01em}${tag}`;
  return page(VW, VH, C.deep, `<div class="cap">${esc(SCENES[scene])}</div><div class="full"><img src="${pathToFileURL(raw)}">${chrome(pt)}</div><div class="tag">DRAFT MOCKUP</div>`, css);
}
function endCard() {
  const css = `body{background-image:radial-gradient(circle at 50% 42%, rgba(233,145,45,.28), rgba(233,145,45,0) 520px)}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${C.ink};text-align:center}
.icon{width:250px;height:250px;border-radius:56px;overflow:hidden;box-shadow:0 0 0 3px rgba(246,240,226,.14), 0 30px 80px rgba(0,0,0,.6)}
.icon svg{width:100%;height:100%;display:block}
.n{font:500 104px/1 NY,serif;margin-top:56px;letter-spacing:-0.015em}
.t{font:400 42px/1.3 -apple-system,system-ui;color:${C.dim};margin-top:26px}${tag}`;
  return page(VW, VH, C.deep, `<div class="c"><div class="icon">${ICON_SVG}</div><div class="n">${esc(APP_NAME)}</div><div class="t">${esc(TAGLINE)}</div></div><div class="tag">DRAFT MOCKUP</div>`, css);
}

// ---- rendering

async function render(b, work, name, W, H, html) {
  const file = join(work, `${name}.html`);
  writeFileSync(file, html);
  await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await b.send('Page.navigate', { url: `${pathToFileURL(file)}?${Math.random()}` });
  await sleep(250);
  await b.run(`new Promise((r) => document.readyState === 'complete' ? r() : addEventListener('load', r)).then(() => document.fonts.ready).then(() => Promise.all([...document.images].map((i) => i.decode())))`);
  await sleep(250);
  const png = await b.shot();
  const [w, h, colour] = [png.readUInt32BE(16), png.readUInt32BE(20), png[25]];
  if (w !== W || h !== H || colour !== 2) throw new Error(`${name}: got ${w}x${h}, colour type ${colour}; wanted ${W}x${H} RGB with no alpha`);
  return png;
}

const strip = (files, w, h, gap = 36) => `<!doctype html><style>html,body{margin:0;background:#0c0b09}.r{display:flex;gap:${gap}px;padding:48px}img{width:${w}px;height:${h}px;border-radius:18px}</style><div class="r">${files.map((f) => `<img src="${pathToFileURL(f)}">`).join('')}</div>`;

// Review strips: one per shape. The first iPhone size keeps the plain names; 6.9" looks the same, so it has none.
const suffix = (size) => (size === SIZES[0] ? '' : `-${size.name}`);
const overviews = SIZES.filter((s) => picked(s) && (s === SIZES[0] || s.wide));

async function compose() {
  const spots = JSON.parse(readFileSync(join(rawDir, 'spots.json'), 'utf8'));
  const work = mkdtempSync(join(tmpdir(), 'nightturn-package-frames-'));
  const b = await browser();
  try {
    for (const [name, set] of Object.entries(SETS)) {
      if (onlySet && onlySet !== name) continue;
      for (const size of SIZES.filter(picked)) {
        const { W, H } = layout(size);
        const out = join(base, 'screenshots', name, size.name);
        mkdirSync(out, { recursive: true });
        for (const [i, shot] of SHOTS.entries()) {
          if (!existsSync(raws(size, shot.file))) throw new Error(`Missing ${raws(size, shot.file)}; run without --compose first`);
          const found = spots[deviceOf(size).name][shot.file];
          const spot = shot.spot && found ? { ...found, padTop: shot.spot.padTop, padBottom: shot.spot.padBottom, wide: shot.spot.wide, ...(size.wide ? shot.spot.wideCanvas : null) } : null;
          writeFileSync(join(out, `${shot.file}.png`), await render(b, work, 'shot', W, H, set.frame(size, shot, i, spot)));
        }
        console.log(`composed screenshots/${name}/${size.name}`);
      }
      for (const size of overviews) {
        const files = SHOTS.map((s) => join(base, 'screenshots', name, size.name, `${s.file}.png`));
        const w = size.wide ? 520 : 402, h = Math.round((w * size.height) / size.width);
        writeFileSync(join(base, 'screenshots', name, `overview${suffix(size)}.png`), await render(b, work, 'strip', 96 + files.length * w + (files.length - 1) * 36, h + 96, strip(files, w, h)));
      }
    }
    if (onlySet) return;
    // All four sets' first three frames, stacked: the comparison that matters (search shows frames 1 to 3).
    for (const size of overviews) {
      const w = size.wide ? 420 : 300, h = Math.round((w * size.height) / size.width);
      const rows = Object.keys(SETS).map((n) => SHOTS.slice(0, 3).map((s) => join(base, 'screenshots', n, size.name, `${s.file}.png`)));
      const cmp = `<!doctype html><style>html,body{margin:0;background:#0c0b09;font:600 30px -apple-system;color:#ADA392}.r{display:flex;gap:24px;padding:0 40px 40px;align-items:center}.r span{width:170px}img{width:${w}px;height:${h}px;border-radius:14px}</style><div style="height:40px"></div>${rows.map((r, k) => `<div class="r"><span>${Object.values(SETS)[k].title.split(' ')[0]}</span>${r.map((f) => `<img src="${pathToFileURL(f)}">`).join('')}</div>`).join('')}`;
      writeFileSync(join(base, 'screenshots', `compare-first-three${suffix(size)}.png`), await render(b, work, 'cmp', 40 + 170 + 24 + 3 * w + 2 * 24 + 40, 40 + rows.length * (h + 40), cmp));
    }
    if (onlySizes) { writeFileSync(join(base, 'index.html'), gallery()); return; } // banners and preview stay as they are
    // Banners
    mkdirSync(join(base, 'header'), { recursive: true });
    for (const kind of ['header', 'universal', 'search']) {
      const { W, H, html } = banner(kind);
      writeFileSync(join(base, 'header', `${kind}.png`), await render(b, work, kind, W, H, html));
      console.log(`composed header/${kind}`);
    }
    // Preview mockup
    const vdir = join(rawDir, 'video');
    if (existsSync(join(vdir, 'sequence.json'))) {
      const seq = JSON.parse(readFileSync(join(vdir, 'sequence.json'), 'utf8'));
      const fdir = join(work, 'video');
      mkdirSync(fdir);
      const manifest = [];
      let k = 0;
      let prev = null;
      for (const s of seq) {
        const f = join(fdir, `${String(k++).padStart(3, '0')}.png`);
        writeFileSync(f, await render(b, work, 'v', VW, VH, videoFrame(join(vdir, s.file), s.scene)));
        // A short crossfade between screens; none inside one (faster flows on into months on the same screen).
        const same = prev === s.scene || (prev === 'faster' && s.scene === 'months');
        manifest.push({ file: f, hold: s.hold, fade: prev && !same ? 12 : 0 });
        prev = s.scene;
      }
      const end = join(fdir, 'end.png');
      writeFileSync(end, await render(b, work, 'end', VW, VH, endCard()));
      manifest.push({ file: end, hold: 75, fade: 12 });
      const pdir = join(base, 'preview');
      mkdirSync(pdir, { recursive: true });
      writeFileSync(join(pdir, 'poster.png'), readFileSync(manifest[0].file));
      const picks = seq.map((s, j) => (j === seq.length - 1 || seq[j + 1].scene !== s.scene ? j : -1)).filter((j) => j >= 0).map((j) => manifest[j].file); // each scene's last, settled frame
      picks.push(end);
      const sb = `<!doctype html><style>html,body{margin:0;background:${C.deep}}.r{display:flex;gap:40px;padding:40px}img{width:443px;height:960px;border-radius:24px}</style><div class="r">${picks.map((f) => `<img src="${pathToFileURL(f)}">`).join('')}</div>`;
      writeFileSync(join(pdir, 'storyboard.png'), await render(b, work, 'sb', 40 + picks.length * 483, 1040, sb));
      const mf = join(work, 'manifest.json');
      writeFileSync(mf, JSON.stringify(manifest));
      const total = manifest.reduce((t, m) => t + m.hold + m.fade, 0);
      console.log(`encoding preview mockup, ${(total / 30).toFixed(1)} s`);
      execFileSync('swift', [join(root, 'scripts', 'encode-preview.swift'), mf, join(pdir, 'preview-mockup.mp4'), String(VW), String(VH)], { stdio: 'inherit' });
    }
    writeFileSync(join(base, 'index.html'), gallery());
  } finally {
    await b.close();
    rmSync(work, { recursive: true, force: true });
  }
}

function gallery() {
  return `<!doctype html><meta charset="utf-8"><title>${esc(APP_NAME)} App Store package</title>
<style>body{margin:0;padding:40px;background:#0c0b09;color:${C.ink};font:16px -apple-system,system-ui}h1,h2{font-family:Georgia,serif;font-weight:500}p{max-width:60em;color:${C.dim}}
.row{display:flex;gap:24px;overflow-x:auto;padding:12px 0}.row img{height:620px;border-radius:14px}img.wide{width:100%;max-width:1400px;border-radius:10px}video{height:620px;border-radius:14px}</style>
<h1>${esc(APP_NAME)}: App Store package (draft)</h1><p>Nothing here has been uploaded. Paper is the set to ship. See README.md.</p>
${Object.entries(SETS).map(([n, s]) => `<h2>${esc(s.title)}</h2><p>${esc(s.idea)}</p><div class="row">${SHOTS.map((x) => `<img src="screenshots/${n}/iphone-6.9/${x.file}.png" alt="${esc(x.headline.join(' '))}">`).join('')}</div>${SIZES.filter((z) => z.wide).map((z) => `<p>${esc(z.label)}</p><div class="row">${SHOTS.map((x) => `<img src="screenshots/${n}/${z.name}/${x.file}.png" alt="${esc(x.headline.join(' '))}">`).join('')}</div>`).join('')}`).join('\n')}
<h2>Product page header (21:9)</h2><img class="wide" src="header/header.png">
<h2>Universal asset</h2><img class="wide" src="header/universal.png">
<h2>Search results asset (3:2)</h2><img class="wide" src="header/search.png" style="max-width:900px">
<h2>App preview, mockup (cannot be submitted)</h2><video src="preview/preview-mockup.mp4" controls loop muted playsinline></video> <img src="preview/storyboard.png" class="wide">
`;
}

const videoOnly = process.argv.includes('--video-only');
if (!composeOnly) await serveWithDemo(PORT, async () => { if (!videoOnly) await captureStills(); if (!onlySizes && !process.argv.includes('--no-video')) await captureVideo(); });
await compose();
process.exit(0);
