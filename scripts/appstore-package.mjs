// App Store draft package: a refreshed screenshot set ("Lamplight"), product page header and
// search art, and an app preview mockup. Draft only; nothing here is uploaded anywhere.
//
//   npm run appstore:package                capture the app, then build everything
//   npm run appstore:package -- --compose   rebuild from appstore/package/raw/ without recapturing
//
// Output goes to appstore/package/ (see its README). The older concept directions in
// appstore/mockups/ (tilt, callout, paper) are made by scripts/appstore-mockups.mjs and are
// not touched here.
//
// Capture works like scripts/appstore-mockups.mjs: the real app (scripts/preview.mjs, a web
// build) in headless Chrome with the seed library, which is Jonah's own reading, and the clock
// pinned to the evening of the seed's last night. The only things done in the throwaway
// browser are what the older scripts already do: a finish date for Red Rising (the seed's own
// date has passed) and two timed laps for the timer frame.
//
// The preview video is a MOCKUP made from these browser captures. A real App Store preview
// has to be recorded on a device; see appstore/package/preview/README.md.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const APP_NAME = 'NightTurn';
const TAGLINE = 'A stopwatch for your reading';

const root = join(import.meta.dirname, '..');
const base = join(root, 'appstore', 'package');
const rawDir = join(base, 'raw');
const composeOnly = process.argv.includes('--compose');
const PORT = 8126;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const serifFile = '/System/Library/Fonts/NewYork.ttf';
const CLOCK = '2026-12-05T22:40:00-05:00';
const STATUS_TIME = '10:40';
// Apple requires the "iPhone with Dynamic Island (medium display)" set; 1206 x 2622 is one of
// its accepted sizes. 1320 x 2868 is the large-display size, optional.
const SIZES = [
  { name: 'iphone-6.3', width: 402, height: 874 },
  { name: 'iphone-6.9', width: 440, height: 956 },
];
const STATUS = 62;
const FOOT = 24;
const MIN = 60_000;
const TARGET_DATE = '2026-12-13';
const C = { bg: '#151310', deep: '#0E0C0A', raised: '#2A2621', ink: '#F6F0E2', dim: '#ADA392', accent: '#E9912D' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The shipped icon (D5 moon at 10 degrees), from appstore/icon/crescent-final.svg on main.
// This branch's assets/icon.png predates it, so it is inlined here.
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#151310"/><path d="M725.3 567.5C661.0 678.2 522.7 721.1 407.1 666.3C291.5 611.4 237.2 477.1 282.3 357.4C327.4 237.6 456.7 172.4 579.8 207.4C537.2 272.1 529.1 353.7 558.2 425.6C587.2 497.4 649.7 550.5 725.3 567.5Z" fill="#E9912D"/><path d="M512.0 536.0C392.3 497.2 272.6 462.0 170.0 462.0L170.0 750.0C272.6 750.0 392.3 785.2 512.0 824.0Z" fill="#151310"/><path d="M512.0 536.0C631.7 497.2 751.4 462.0 854.0 462.0L854.0 750.0C751.4 750.0 631.7 785.2 512.0 824.0Z" fill="#151310"/><path d="M499.0 560.0C394.4 526.0 289.7 494.0 200.0 494.0L200.0 732.0C289.7 732.0 394.4 764.0 499.0 798.0Z" fill="#F6F0E2"/><path d="M525.0 560.0C629.6 526.0 734.3 494.0 824.0 494.0L824.0 732.0C734.3 732.0 629.6 764.0 525.0 798.0Z" fill="#F6F0E2"/></svg>`;

// ---- the screenshot set, in store order, ranked by what the reader gets out of it.
// `eyebrow` names the feature, `headline` says the benefit, `sub` is one supporting line.
// `spot` marks the part of the real screen to light up: from the line with text `from` to the
// line with text `to` (first match after `from`), padded.
const SHOTS = [
  {
    file: '01-timer',
    eyebrow: null, // the first frame carries the icon and name instead
    headline: ['A stopwatch', 'for your reading'],
    sub: 'Tap Lap every ten pages and see every split.',
    spot: null, // the hero frame shows the whole timer
  },
  {
    file: '02-faster',
    eyebrow: 'Your pace',
    headline: ['See how much', 'faster you are getting'],
    sub: 'Measured from timed laps, never guessed.',
    spot: { from: 'faster than when you started', to: 'for 10 pages', toNth: 1, padBottom: 18 },
  },
  {
    file: '03-finish',
    eyebrow: 'Finish line',
    headline: ['Know the night', 'you will finish'],
    sub: 'Worked out from how you actually read.',
    spot: { from: 'Finish by Dec', to: 'On pace for your' },
  },
  {
    file: '04-sessions',
    eyebrow: 'Every session',
    headline: ['Every night, measured', 'against your best'],
    sub: 'Records, personal bests and the trend between them.',
    spot: { from: 'Your latest session', to: 'Tap a point' },
  },
  {
    file: '05-shelf',
    eyebrow: 'Goals',
    headline: ['Chase your best', 'reading year'],
    sub: 'A spine for every book that year. Fill this year’s shelf.',
    spot: { from: 'Reading like', to: 'spines, one for each' },
  },
  {
    file: '06-tonight',
    eyebrow: 'Private by design',
    headline: ['Your books stay', 'on your phone'],
    sub: 'No account, no ads, no tracking. Works offline.',
    spot: null, // the claim is about the whole app, so nothing is singled out
  },
];

// ---- browser plumbing (same approach as scripts/appstore-mockups.mjs)

async function browser() {
  const profile = mkdtempSync(join(tmpdir(), 'nightturn-package-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-color-profile=srgb', '--allow-file-access-from-files', 'about:blank'], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 80 && !page; i++) {
    await sleep(250);
    try {
      const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
    } catch {}
  }
  if (!page) throw new Error('Chrome did not start');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) waiting.get(d.id)?.(d);
    else if (d.method === 'Runtime.exceptionThrown') console.warn('page exception:', d.params.exceptionDetails.exception?.description?.slice(0, 300));
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, (d) => (d.error ? reject(new Error(`${method}: ${d.error.message}`)) : resolve(d.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;
  await send('Runtime.enable');
  await send('Page.enable');
  const shot = async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
  const close = async () => {
    ws.close();
    proc.kill();
    await sleep(800);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return { send, run, shot, close };
}

function prepare(clockStart, serif) {
  const Real = Date;
  let offset = clockStart - Real.now();
  const now = () => Real.now() + offset;
  globalThis.Date = class extends Real {
    constructor(...a) { a.length ? super(...a) : super(now()); }
    static now() { return now(); }
  };
  globalThis.__advance = (ms) => { offset += ms; };
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `@font-face{font-family:"New York";src:url(${serif});font-weight:100 900}
      [class*="navigationMenuRoot"]{display:none!important}
      ::-webkit-scrollbar{display:none}`;
    document.head.append(style);
  });
}

/** A browser on the app preview, sized like the phone screen minus the drawn status bar. */
async function appBrowser(size) {
  const b = await browser();
  const serif = `data:font/ttf;base64,${readFileSync(serifFile).toString('base64')}`;
  await b.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height - STATUS - FOOT, deviceScaleFactor: 3, mobile: true });
  await b.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await b.send('Network.enable');
  await b.send('Network.setBlockedURLs', { urls: ['*openlibrary.org*'] });
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${prepare})(${Date.parse(CLOCK)}, ${JSON.stringify(serif)})` });
  const findScroller = `(t) => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.textContent.includes(t)) break;
    if (!n) return null; let el = n.parentElement; let s = el.parentElement;
    while (s && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
    return s ? [s, el] : null; }`;
  const p = {
    b,
    async see(text) {
      for (let i = 0; i < 240; i++) {
        if (await b.run(`!!document.body && document.body.innerText.includes(${JSON.stringify(text)})`)) return sleep(600);
        await sleep(250);
      }
      throw new Error(`Never saw "${text}". Page says:\n${await b.run('document.body.innerText')}`);
    },
    async open(path, text) {
      await b.send('Page.navigate', { url: `http://localhost:${PORT}${path}` });
      await sleep(500);
      await p.see(text);
    },
    async tap(label) {
      const at = await b.run(`(() => { const q = ${JSON.stringify(label)};
        const hits = [...document.querySelectorAll('[aria-label],[role=button],[role=tab],button')].filter((e) => {
          const t = (e.getAttribute('aria-label') || e.innerText || '').toLowerCase().trim();
          const r = e.getBoundingClientRect();
          if (!r.width || !t.startsWith(q)) return false;
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return top && (e === top || e.contains(top)); });
        const r = hits.at(-1)?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; })()`);
      if (!at) throw new Error(`Nothing to tap called "${label}"`);
      for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
      await sleep(900);
    },
    /** Where the main scroller would need to be for `text` to sit `gap` points below the top. */
    async scrollTarget(text, gap = 0) {
      const y = await b.run(`(() => { const f = ${findScroller}; const hit = f(${JSON.stringify(text)}); if (!hit) return null; const [s, el] = hit;
        return s.scrollTop + el.getBoundingClientRect().top - s.getBoundingClientRect().top - ${gap}; })()`);
      if (y == null) throw new Error(`Could not find "${text}" in a scroller`);
      return y;
    },
    async scrollSet(anchor, y) {
      await b.run(`(() => { const f = ${findScroller}; const [s] = f(${JSON.stringify(anchor)}); s.scrollTop = ${y}; })()`);
    },
    async scrollTo(text, gap = 0) {
      await p.scrollSet(text, await p.scrollTarget(text, gap));
      await sleep(800);
    },
    async setDate(label, day) {
      const done = await b.run(`(() => { const i = document.querySelector('input[type=date][aria-label=' + ${JSON.stringify(JSON.stringify(label))} + ']');
        if (!i) return false;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(day)});
        i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
      if (!done) throw new Error(`No date field called "${label}"`);
      await sleep(900);
    },
    async advance(ms) {
      await b.run(`__advance(${ms})`);
      await sleep(600);
    },
    /** The box from the line containing `from` to the line containing `to` (the nth match at or after it). */
    async box({ from, to, toNth = 0 }) {
      return b.run(`(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; let a = null; let seen = 0;
        const vis = (r) => r.width && r.bottom > 0 && r.top < innerHeight;
        while ((n = w.nextNode())) {
          const el = n.parentElement;
          if (!n.textContent.trim() || el.children.length) continue; // leaf text only
          const r = el.getBoundingClientRect();
          if (!vis(r)) continue;
          const t = el.textContent;
          if (!a) { if (t.includes(${JSON.stringify(from)})) a = r; else continue; }
          if (t.includes(${JSON.stringify(to)}) && seen++ === ${toNth}) {
            return { top: Math.min(a.top, r.top), bottom: Math.max(a.bottom, r.bottom), left: Math.min(a.left, r.left), right: Math.max(a.right, r.right) };
          }
        }
        return null; })()`);
    },
    async settle() {
      await b.run('document.fonts.ready.then(() => document.activeElement?.blur())');
      await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
      await sleep(1200);
    },
  };
  return p;
}

// The same steps for the stills and the video: a finish date, then the timer with two laps.
async function setFinishDate(p) {
  await p.open('/book/b1', 'Finish line');
  await p.setDate('Finish by', TARGET_DATE);
}
async function startTimerWithLaps(p) {
  await p.open('/', 'Start reading');
  await p.tap('start reading');
  await p.see('Start the clock');
  await p.tap('start the clock');
  await p.see('Stop and log');
  for (const ms of [11 * MIN + 2000, 10 * MIN + 49_000]) {
    await p.advance(ms);
    await p.tap('lap. tap');
  }
  await sleep(5500); // let the lap toast clear
}

const STILLS = {
  '01-timer': async (p) => p.advance(8 * MIN + 41_000), // timer already running from startTimerWithLaps
  '02-faster': async (p) => { await p.open('/progress?view=speed', 'Records'); },
  '03-finish': async (p) => { await p.open('/', 'Tonight'); await p.scrollTo('Finish by Dec', 34); },
  '04-sessions': async (p) => { await p.open('/progress?view=speed', 'Records'); await p.scrollTo('Your latest session', 150); },
  '05-shelf': async (p) => { await p.open('/progress?view=books', 'Reading like'); },
  '06-tonight': async (p) => { await p.open('/', 'Tonight'); },
};

async function serve(fn) {
  const server = spawn(process.execPath, [join(root, 'scripts', 'preview.mjs')], { cwd: root, env: { ...process.env, PORT: String(PORT), EXPO_PUBLIC_INCLUDE_SEED: '1' } });
  let log = '';
  server.stdout.on('data', (d) => (log += d));
  server.stderr.on('data', (d) => (log += d));
  try {
    console.log('Building the app preview...');
    while (!log.includes(`localhost:${PORT}`)) {
      if (server.exitCode !== null) throw new Error(log.slice(-3000));
      await sleep(500);
    }
    await fn();
  } finally {
    server.kill();
  }
}

async function captureStills() {
  const spots = {};
  for (const size of SIZES) {
    const p = await appBrowser(size);
    spots[size.name] = {};
    try {
      mkdirSync(join(rawDir, size.name), { recursive: true });
      await setFinishDate(p);
      // The timer goes last: while a session runs, the app opens on it.
      for (const shot of [...SHOTS.slice(1), SHOTS[0]]) {
        if (shot.file === '01-timer') await startTimerWithLaps(p);
        await STILLS[shot.file](p);
        await p.settle();
        spots[size.name][shot.file] = shot.spot ? await p.box(shot.spot) : null;
        writeFileSync(join(rawDir, size.name, `${shot.file}.png`), await p.b.shot());
        console.log(`captured ${size.name}/${shot.file}`, !shot.spot || spots[size.name][shot.file] ? '' : '(spotlight text not on screen)');
      }
    } finally {
      await p.b.close();
    }
  }
  writeFileSync(join(rawDir, 'spots.json'), JSON.stringify(spots, null, 1) + '\n');
}

// Preview footage: a sequence of real screens, each with how long to hold it (in 30 fps frames).
const VIDEO_SIZE = SIZES[0];
async function captureVideo() {
  const dir = join(rawDir, 'video');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const seq = [];
  let n = 0;
  const p = await appBrowser(VIDEO_SIZE);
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
    await setFinishDate(p);
    // Scene 2: Speed, from the headline gain down to the session chart.
    await p.open('/progress?view=speed', 'Records');
    await p.settle();
    await grab('pace', 50);
    const to = await p.scrollTarget('Your latest session', 150);
    await glide('pace', 'Records', 0, to, 36);
    await grab('pace', 40);
    // Scene 3: Tonight, gliding to the finish line.
    await p.open('/', 'Tonight');
    await p.settle();
    await grab('finish', 30);
    const fin = await p.scrollTarget('Finish by Dec', 34);
    await glide('finish', 'Tonight', 0, fin, 30);
    await grab('finish', 50);
    // Scene 4: the shelf of spines.
    await p.open('/progress?view=books', 'Reading like');
    await p.settle();
    await grab('shelf', 75);
    // Scene 1 is captured last (a running timer takes over the app) and moved to the front below.
    await startTimerWithLaps(p);
    // Scene 1: the lap clock ticking, one real capture per second.
    await p.advance(8 * MIN + 33_000);
    await p.settle();
    for (let s = 0; s < 6; s++) {
      await grab('timer', 30);
      await p.b.run('__advance(1000)');
      await sleep(350);
    }
  } finally {
    await p.b.close();
  }
  const order = ['timer', 'pace', 'finish', 'shelf'];
  seq.sort((x, y) => order.indexOf(x.scene) - order.indexOf(y.scene));
  writeFileSync(join(dir, 'sequence.json'), JSON.stringify(seq, null, 1) + '\n');
}

// ---- composition

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Status bar and home indicator drawn over a captured screen, all in final pixels (`pt` = 1 point). */
function chrome(pt) {
  return `<div class="status" style="height:${62 * pt}px;font:600 ${17 * pt}px/${62 * pt}px -apple-system,system-ui"><span class="time" style="left:${30 * pt}px;width:${80 * pt}px;top:${2 * pt}px">${STATUS_TIME}</span>
<span class="island" style="top:${14 * pt}px;width:${125 * pt}px;height:${37 * pt}px;margin-left:${-62.5 * pt}px;border-radius:${19 * pt}px"></span>
<svg viewBox="0 0 68 13" style="right:${32 * pt}px;top:${26 * pt}px;width:${68 * pt}px;height:${13 * pt}px"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
<path d="M31 12l-2.6-3.1a4 4 0 0 1 5.2 0zM26.2 6.4a7.4 7.4 0 0 1 9.6 0l-1.4 1.7a5.2 5.2 0 0 0-6.8 0zM23.6 3.3a11.4 11.4 0 0 1 14.8 0L37 5a9.2 9.2 0 0 0-12 0z"/>
<rect x="42" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="#F6F0E2" stroke-opacity=".45"/><rect x="44" y="2.5" width="16" height="8" rx="2"/><rect x="66" y="4.5" width="1.6" height="4" rx=".8" fill-opacity=".5"/></svg></div>
<div class="home" style="bottom:${8 * pt}px;width:${140 * pt}px;margin-left:${-70 * pt}px;height:${5 * pt}px;border-radius:${3 * pt}px"></div>`;
}

/** A phone of screen width `screenW` final pixels showing capture `raw`, with an optional spotlight box (capture points). */
function phone(size, raw, screenW, spot) {
  const pt = screenW / size.width;
  const bezel = 12 * pt;
  const screenH = size.height * pt;
  let light = '';
  if (spot) {
    const pad = 10;
    const x = Math.max(6, spot.left - pad), y = spot.top - pad;
    const w = Math.min(size.width - 6, spot.right + pad) - x, h = spot.bottom - spot.top + pad + (spot.padBottom ?? pad);
    light = `<div class="spot" style="left:${x * pt}px;top:${(STATUS + y) * pt}px;width:${w * pt}px;height:${h * pt}px;border-radius:${16 * pt}px;border:${1.6 * pt}px solid rgba(233,145,45,.9);box-shadow:0 0 0 ${2000 * pt}px rgba(8,7,5,.48), 0 0 ${30 * pt}px rgba(233,145,45,.25)"></div>`;
  }
  return {
    width: screenW + bezel * 2,
    height: screenH + bezel * 2,
    pt,
    html: `<div class="phone" style="width:${screenW}px;height:${screenH}px;border:${bezel}px solid #050403;border-radius:${55 * pt + bezel}px;box-shadow:0 0 0 ${1 * pt}px #5A5045 inset, 0 0 0 ${1 * pt}px #3A332B">
<div class="screen" style="border-radius:${55 * pt}px"><img src="${pathToFileURL(raw)}" style="top:${STATUS * pt}px;height:${(size.height - STATUS - FOOT) * pt}px">${light}${chrome(pt)}</div></div>`,
  };
}

const BASE_CSS = `.phone{position:relative;box-sizing:content-box;background:#050403}
.screen{position:relative;width:100%;height:100%;overflow:hidden;background:${C.bg}}
.screen img{position:absolute;left:0;width:100%}
.spot{position:absolute;box-sizing:border-box;pointer-events:none}
.status{position:absolute;inset:0 0 auto 0;color:${C.ink}}
.time{position:absolute;text-align:center}
.island{position:absolute;left:50%;background:#000}
.status svg{position:absolute;fill:${C.ink}}
.home{position:absolute;left:50%;background:${C.ink}}`;

function page(W, H, body, css) {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:NY;src:url(${pathToFileURL(serifFile)});font-weight:100 900}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${C.bg}}
${BASE_CSS}
${css}
</style>${body}`;
}

/**
 * The lamp light. Frames 1-3 show side by side in search results, so their glow is drawn on one
 * long strip and each frame shows its slice: the light runs on across the three.
 */
function lamp(i, W, H) {
  const strip = Math.floor(i / 3) * 3; // first frame of this strip of three
  const x0 = (i - strip) * W;
  const lights = i < 3
    ? [[0.7, 0.24, 0.9, 0.2], [1.6, 0.3, 0.85, 0.15], [2.5, 0.24, 0.85, 0.15]]
    : [[0.5, 0.26, 0.85, 0.15], [1.5, 0.3, 0.85, 0.14], [2.5, 0.26, 0.85, 0.15]];
  return lights.map(([x, y, r, a]) => `radial-gradient(circle at ${x * W - x0}px ${y * H}px, rgba(233,145,45,${a}) 0, rgba(233,145,45,${a * 0.3}) ${r * W * 0.4}px, rgba(233,145,45,0) ${r * W}px)`).join(',');
}

/** One screenshot: eyebrow, headline and line above a large upright phone that runs off the bottom. */
function frame(size, shot, raw, i, spot) {
  const W = size.width * 3, H = size.height * 3, u = W / 1206;
  const hero = i === 0;
  const textTop = (hero ? 150 : 170) * u;
  const phoneTop = (hero ? 760 : 690) * u;
  // The hero phone is a little smaller so the whole Lap button shows.
  const ph = phone(size, raw, W * (hero ? 0.7 : 0.78), spot);
  const head = hero
    ? `<div class="lockup"><span class="icon">${ICON_SVG}</span><span>${esc(APP_NAME)}</span></div>`
    : `<div class="eyebrow">${esc(shot.eyebrow)}</div>`;
  const css = `body{background:${C.bg};background-image:${lamp(i, W, H)}}
.text{position:absolute;left:${96 * u}px;right:${80 * u}px;top:${textTop}px}
.eyebrow{font:600 ${36 * u}px/1 -apple-system,system-ui;letter-spacing:.16em;text-transform:uppercase;color:${C.accent};margin-bottom:${34 * u}px}
.lockup{display:flex;align-items:center;gap:${24 * u}px;font:500 ${50 * u}px/1 NY,serif;color:${C.ink};margin-bottom:${46 * u}px}
.lockup .icon{width:${96 * u}px;height:${96 * u}px;border-radius:${22 * u}px;overflow:hidden;box-shadow:0 0 0 ${2 * u}px rgba(246,240,226,.14)}
.lockup svg{width:100%;height:100%;display:block}
h1{margin:0;font:500 ${(hero ? 112 : 98) * u}px/1.08 NY,serif;color:${C.ink};letter-spacing:-0.015em}
h1 b{display:block;font-weight:500;white-space:nowrap}
p{margin:${30 * u}px 0 0;font:400 ${38 * u}px/1.35 -apple-system,system-ui;color:${C.dim};max-width:${980 * u}px}
.stage{position:absolute;left:0;right:0;top:${phoneTop}px;display:flex;justify-content:center}
.stage .phone{box-shadow:0 0 0 ${1 * ph.pt}px #5A5045 inset, 0 0 0 ${1 * ph.pt}px #3A332B, 0 ${40 * u}px ${120 * u}px rgba(0,0,0,.7)}`;
  return page(W, H, `<div class="text">${head}<h1>${shot.headline.map((l) => `<b>${esc(l)}</b>`).join('')}</h1><p>${esc(shot.sub)}</p></div>
<div class="stage">${ph.html}</div>`, css);
}

/** Header and search art: same scene, laid out for each canvas and its art safe area. */
function banner(kind, rawFor) {
  // Sizes and safe areas from Apple's "Creative assets specifications" (checked 2026-12-10).
  const spec = {
    header: { W: 3840, H: 1646, safe: { x: 1097, y: 493, w: 1646, h: 661 } },
    universal: { W: 5244, H: 2950, safe: { x: 1921, y: 660, w: 1402, h: 962 } },
    search: { W: 3840, H: 2560, safe: { x: 836, y: 765, w: 2168, h: 1030 } },
  }[kind];
  const { W, H, safe } = spec;
  const size = SIZES[0];
  const cx = safe.x + safe.w / 2;
  // Phones sit outside the safe area on the wide canvases (atmosphere that may crop), and inside it on search.
  let phones = '';
  let text = '';
  const s = safe.h / 661; // scale relative to the header's safe area
  if (kind === 'search') {
    const pw = safe.h * 0.415;
    const shots = ['02-faster', '01-timer', '03-finish'];
    const mid = safe.x + safe.w * 0.68;
    phones = shots.map((f, k) => {
      const ph = phone(size, rawFor(f), pw);
      const left = mid + (k - 1) * pw * 1.16 - ph.width / 2;
      const top = safe.y + (safe.h - ph.height) / 2 + (k === 1 ? -safe.h * 0.02 : safe.h * 0.03);
      return `<div class="ph" style="left:${left}px;top:${top}px;transform:rotate(${(k - 1) * 3}deg);z-index:${k === 1 ? 2 : 1}">${ph.html}</div>`;
    }).join('');
    text = `<div class="words small" style="left:${safe.x}px;top:${safe.y}px;width:${safe.w * 0.4}px;height:${safe.h}px">
<div class="lock"><span class="icon">${ICON_SVG}</span></div><div class="name">${esc(APP_NAME)}</div><div class="tag">${esc(TAGLINE)}</div></div>`;
  } else {
    const pw = H * 0.42;
    const sideShots = [['02-faster', -1], ['03-finish', 1]];
    phones = sideShots.map(([f, side]) => {
      const ph = phone(size, rawFor(f), pw);
      const left = side < 0 ? safe.x - ph.width - W * 0.035 : safe.x + safe.w + W * 0.035;
      return `<div class="ph" style="left:${left}px;top:${H * 0.2}px;transform:rotate(${side * 5}deg)">${ph.html}</div>`;
    }).join('');
    text = `<div class="words" style="left:${safe.x}px;top:${safe.y}px;width:${safe.w}px;height:${safe.h}px;align-items:center;text-align:center">
<div class="lock"><span class="icon">${ICON_SVG}</span></div><div class="name">${esc(APP_NAME)}</div><div class="tag">${esc(TAGLINE)}</div></div>`;
  }
  const css = `body{background:${C.deep};background-image:radial-gradient(ellipse ${W * 0.42}px ${H * 0.6}px at ${cx}px ${safe.y + safe.h * 0.42}px, rgba(233,145,45,.24), rgba(233,145,45,.06) 55%, rgba(233,145,45,0)), linear-gradient(${C.deep}, ${C.bg})}
.ph{position:absolute}
.ph .phone{box-shadow:0 0 0 2px #3A332B, 0 ${40 * s}px ${120 * s}px rgba(0,0,0,.75)}
.words{position:absolute;display:flex;flex-direction:column;justify-content:center;color:${C.ink}}
.lock .icon{display:block;width:${170 * s}px;height:${170 * s}px;border-radius:${38 * s}px;overflow:hidden;box-shadow:0 0 0 ${3 * s}px rgba(246,240,226,.14), 0 ${20 * s}px ${60 * s}px rgba(0,0,0,.5)}
.lock svg{width:100%;height:100%;display:block}
.name{font:500 ${150 * s}px/1 NY,serif;letter-spacing:-0.015em;margin-top:${40 * s}px}
.tag{font:400 ${62 * s}px/1.25 -apple-system,system-ui;color:${C.dim};margin-top:${26 * s}px}
.small .lock .icon{width:${130 * s}px;height:${130 * s}px;border-radius:${29 * s}px}
.small .name{font-size:${100 * s}px;margin-top:${30 * s}px}
.small .tag{font-size:${44 * s}px;white-space:nowrap}
${process.env.SHOW_SAFE ? `.safe{position:absolute;left:${safe.x}px;top:${safe.y}px;width:${safe.w}px;height:${safe.h}px;outline:6px dashed #4af;z-index:9}` : ''}`;
  return { W, H, html: page(W, H, `${phones}${text}<div class="safe"></div>`, css) };
}

/** One preview video frame: the full screen, status bar drawn, with a caption chip for the scene. */
const SCENES = {
  timer: 'Tap Lap every ten pages',
  pace: 'Watch your real pace improve',
  finish: 'Know the night you will finish',
  shelf: 'Chase your best reading year',
};
const VW = 886, VH = 1920;
function videoFrame(raw, scene) {
  const size = VIDEO_SIZE;
  const band = 300; // caption band above the screen
  const pt = (VH - band - 40) / size.height;
  const sw = size.width * pt, sh = size.height * pt;
  const left = (VW - sw) / 2;
  const css = `body{background:${C.deep};background-image:radial-gradient(circle at 50% 0, rgba(233,145,45,.2), rgba(233,145,45,0) 700px)}
.full{position:absolute;left:${left}px;top:${band}px;width:${sw}px;height:${sh}px;overflow:hidden;border-radius:${46 * pt}px;background:${C.bg};box-shadow:0 0 0 2px #3A332B, 0 30px 80px rgba(0,0,0,.6)}
.full img{position:absolute;left:0;top:${STATUS * pt}px;width:100%;height:${(size.height - STATUS - FOOT) * pt}px}
.cap{position:absolute;left:60px;right:60px;top:70px;height:${band - 110}px;display:flex;align-items:center;justify-content:center;text-align:center;font:500 58px/1.12 NY,serif;color:${C.ink};letter-spacing:-0.01em}
.tag{position:absolute;right:24px;top:22px;padding:6px 12px;border-radius:8px;border:1.5px solid rgba(246,240,226,.35);font:600 17px -apple-system;letter-spacing:.12em;color:rgba(246,240,226,.6)}`;
  return page(VW, VH, `<div class="cap">${esc(SCENES[scene])}</div><div class="full"><img src="${pathToFileURL(raw)}">${chrome(pt)}</div><div class="tag">DRAFT MOCKUP</div>`, css);
}
function endCard() {
  const css = `body{background:${C.deep};background-image:radial-gradient(circle at 50% 42%, rgba(233,145,45,.28), rgba(233,145,45,0) 520px)}
.c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${C.ink};text-align:center}
.icon{width:250px;height:250px;border-radius:56px;overflow:hidden;box-shadow:0 0 0 3px rgba(246,240,226,.14), 0 30px 80px rgba(0,0,0,.6)}
.icon svg{width:100%;height:100%;display:block}
.n{font:500 104px/1 NY,serif;margin-top:56px;letter-spacing:-0.015em}
.t{font:400 40px/1.3 -apple-system,system-ui;color:${C.dim};margin-top:26px}
.tag{position:absolute;right:24px;top:22px;padding:6px 12px;border-radius:8px;border:1.5px solid rgba(246,240,226,.35);font:600 17px -apple-system;letter-spacing:.12em;color:rgba(246,240,226,.6)}`;
  return page(VW, VH, `<div class="c"><div class="icon">${ICON_SVG}</div><div class="n">${esc(APP_NAME)}</div><div class="t">${esc(TAGLINE)}</div></div><div class="tag">DRAFT MOCKUP</div>`, css);
}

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

async function compose() {
  const spots = JSON.parse(readFileSync(join(rawDir, 'spots.json'), 'utf8'));
  const work = mkdtempSync(join(tmpdir(), 'nightturn-package-frames-'));
  const b = await browser();
  try {
    // Screenshots
    for (const size of SIZES) {
      const out = join(base, 'screenshots', size.name);
      mkdirSync(out, { recursive: true });
      for (const [i, shot] of SHOTS.entries()) {
        const raw = join(rawDir, size.name, `${shot.file}.png`);
        if (!existsSync(raw)) throw new Error(`Missing ${raw}; run without --compose first`);
        const spot = shot.spot && spots[size.name][shot.file] ? { ...spots[size.name][shot.file], padBottom: shot.spot.padBottom } : null;
        writeFileSync(join(out, `${shot.file}.png`), await render(b, work, 'shot', size.width * 3, size.height * 3, frame(size, shot, raw, i, spot)));
      }
      console.log(`composed screenshots/${size.name}`);
    }
    // One overview strip of the required set, for the README and the PR.
    const strip = `<!doctype html><style>html,body{margin:0;background:#0c0b09}.r{display:flex;gap:36px;padding:48px}img{width:402px;height:874px;border-radius:18px}</style><div class="r">${SHOTS.map((s) => `<img src="${pathToFileURL(join(base, 'screenshots', SIZES[0].name, `${s.file}.png`))}">`).join('')}</div>`;
    writeFileSync(join(base, 'screenshots', 'overview.png'), await render(b, work, 'strip', 96 + SHOTS.length * 402 + (SHOTS.length - 1) * 36, 874 + 96, strip));
    // Header and search art
    mkdirSync(join(base, 'header'), { recursive: true });
    const rawFor = (f) => join(rawDir, SIZES[0].name, `${f}.png`);
    for (const kind of ['header', 'universal', 'search']) {
      const { W, H, html } = banner(kind, rawFor);
      writeFileSync(join(base, 'header', `${kind}.png`), await render(b, work, kind, W, H, html));
      console.log(`composed header/${kind}`);
    }
    // Preview mockup frames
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
        // A short crossfade between scenes; none inside a scene.
        manifest.push({ file: f, hold: s.hold, fade: prev && prev !== s.scene ? 12 : 0 });
        prev = s.scene;
      }
      const end = join(fdir, 'end.png');
      writeFileSync(end, await render(b, work, 'end', VW, VH, endCard()));
      manifest.push({ file: end, hold: 75, fade: 12 });
      const pdir = join(base, 'preview');
      mkdirSync(pdir, { recursive: true });
      // Poster frame and a storyboard strip, for looking at without playing the video.
      writeFileSync(join(pdir, 'poster.png'), readFileSync(manifest[0].file));
      const picks = [0, ...seq.map((s, j) => (j && seq[j - 1].scene !== s.scene ? j : -1)).filter((j) => j > 0)].map((j) => manifest[j].file);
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
  return `<!doctype html><meta charset="utf-8"><title>${esc(APP_NAME)} App Store draft package</title>
<style>body{margin:0;padding:40px;background:#0c0b09;color:${C.ink};font:16px -apple-system,system-ui}h1,h2{font-family:NY,Georgia,serif;font-weight:500}p{max-width:60em;color:${C.dim}}
.row{display:flex;gap:24px;overflow-x:auto;padding:12px 0}.row img{height:620px;border-radius:14px}img.wide{width:100%;max-width:1400px;border-radius:10px}video{height:620px;border-radius:14px}</style>
<h1>${esc(APP_NAME)}: App Store draft package</h1><p>Draft. Nothing here has been uploaded. See README.md for what each file is and what is still to decide.</p>
<h2>Screenshots, Lamplight (6.3-inch set)</h2><div class="row">${SHOTS.map((s) => `<img src="screenshots/iphone-6.3/${s.file}.png" alt="${esc(s.headline.join(' '))}">`).join('')}</div>
<h2>Product page header (21:9)</h2><img class="wide" src="header/header.png">
<h2>Universal asset (16:9)</h2><img class="wide" src="header/universal.png">
<h2>Search results asset (3:2)</h2><img class="wide" src="header/search.png" style="max-width:900px">
<h2>App preview, mockup</h2><video src="preview/preview-mockup.mp4" controls loop muted playsinline></video> <img src="preview/storyboard.png" class="wide">
`;
}

if (!composeOnly) await serve(async () => { await captureStills(); await captureVideo(); });
await compose();
process.exit(0);
