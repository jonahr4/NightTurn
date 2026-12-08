// Regenerates the App Store screenshot set. No packages beyond the project's own;
// needs Node 22+, Google Chrome and macOS (for the New York serif).
//
//   npm run appstore:screenshots                 capture the app, then compose
//   npm run appstore:screenshots -- --compose    only re-compose appstore/raw/
//
// Capture runs the real app (scripts/preview.mjs) in headless Chrome at iPhone
// resolution with the seed library. The only changes made to the page: the clock is
// pinned, New York is supplied for the serif, and the browser-only top tab bar is
// hidden. Inside that throwaway browser it also uses the app to set a new finish date
// (the seed's own date has passed) and to time two and a bit laps; seed/ is not touched.
// The browser has no status bar or home indicator, so the app is captured shorter than
// the phone and those strips are drawn around it. Real iPhone screenshots (full size)
// can be dropped into appstore/raw/<size>/ under the same names; run with --compose.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const outDir = join(root, 'appstore', 'screenshots');
const rawDir = join(root, 'appstore', 'raw');
const composeOnly = process.argv.includes('--compose');
const PORT = 8123;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const serifFile = '/System/Library/Fonts/NewYork.ttf';

// Evening of the last night in the seed library, so "today" has real reading in it.
const CLOCK = '2026-12-05T22:40:00-05:00';
const STATUS_TIME = '10:40';

// Both at 3x. iphone-6.3 is the size Apple requires; iphone-6.9 is the largest.
const SIZES = [
  { name: 'iphone-6.3', width: 402, height: 874 }, // 1206 x 2622
  { name: 'iphone-6.9', width: 440, height: 956 }, // 1320 x 2868
];
const STATUS = 62; // points left for the status bar above the app
const FOOT = 24; // and for the home indicator below it
const TARGET_DATE = '2026-12-13';
const MIN = 60_000;

// Store order. `headline` lines are set by hand so they break well.
// `at` is the capture order: the timer goes last because it leaves a session running.
const SHOTS = [
  { file: '01-tonight', headline: ['Pick up where', 'you left off'], at: 1,
    capture: async (p) => {
      await p.open('/book/b1', 'Finish line');
      await p.setDate('Finish by', TARGET_DATE);
      await p.open('/', 'Finish by Dec 13');
    } },
  {
    file: '02-timer',
    headline: ['Time your reading,', 'ten pages a lap'],
    at: 6,
    // Two laps near the seed's usual pace, then part of a third.
    capture: async (p) => {
      await p.open('/', 'Start reading');
      await p.tap('start reading');
      await p.see('Start the clock');
      await p.tap('start the clock');
      await p.see('Stop and log');
      for (const ms of [11 * MIN + 2000, 10 * MIN + 49_000]) {
        await p.advance(ms);
        await p.tap('lap. tap');
      }
      await sleep(5500); // let the lap verdict clear
      await p.advance(8 * MIN + 41_000);
    },
  },
  { file: '03-book', headline: ['Know how long', 'is left'], at: 2, capture: async (p) => { await p.open('/book/b1', 'Your time in this book'); } },
  { file: '04-speed', headline: ['See your pace,', 'then and now'], at: 3, capture: async (p) => { await p.open('/progress?view=speed', 'Records'); } },
  { file: '05-shelf', headline: ['Chase your best', 'reading year'], at: 4, capture: async (p) => { await p.open('/progress?view=books', 'Reading like 2020'); } },
  {
    file: '06-books',
    headline: ['Line up', 'what is next'],
    at: 5,
    capture: async (p) => {
      await p.open('/books', 'Red Rising');
      await p.tap('want');
      await p.see('Small Fry');
    },
  },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function browser() {
  const profile = mkdtempSync(join(tmpdir(), 'marginalia-shots-'));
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
  const close = async () => {
    ws.close();
    proc.kill();
    await sleep(800);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
  return { send, run, close };
}

/** Runs in the page before the app does. */
function prepare(clockStart, serif, insetTop) {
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

async function capture() {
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
    const serif = `data:font/ttf;base64,${readFileSync(serifFile).toString('base64')}`;
    for (const size of SIZES) {
      const b = await browser();
      try {
        mkdirSync(join(rawDir, size.name), { recursive: true });
        await b.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height - STATUS - FOOT, deviceScaleFactor: 3, mobile: true });
        await b.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
        await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
        // Nothing on these screens needs the catalogue, and a capture should not depend on it.
        await b.send('Network.enable');
        await b.send('Network.setBlockedURLs', { urls: ['*openlibrary.org*'] });
        await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${prepare})(${Date.parse(CLOCK)}, ${JSON.stringify(serif)})` });

        const p = {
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
        };

        for (const shot of [...SHOTS].sort((x, y) => x.at - y.at)) {
          await shot.capture(p);
          await b.run('document.fonts.ready.then(() => document.activeElement?.blur())');
          await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
          await sleep(1500); // images and the spines' entrance
          const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
          writeFileSync(join(rawDir, size.name, `${shot.file}.png`), Buffer.from(data, 'base64'));
          console.log(`captured ${size.name}/${shot.file}`);
        }
      } finally {
        await b.close();
      }
    }
  } finally {
    server.kill();
  }
}

/** One store image: headline, then the screen in a plain phone outline. All in final pixels. */
function frame(size, shot, raw) {
  const W = size.width * 3;
  const H = size.height * 3;
  const u = W / 1206; // everything scales from the 6.3" layout
  const top = 560 * u;
  const bezel = 18 * u;
  const bottom = 90 * u;
  const screenH = H - top - bottom - bezel * 2;
  const k = screenH / H; // screen pixels per capture pixel
  const screenW = W * k;
  const pt = 3 * k; // one iPhone point, on the framed screen
  // A real device screenshot is full size and brings its own status bar.
  const rawH = readFileSync(raw).readUInt32BE(20);
  const real = rawH === H;
  if (!real && rawH !== H - (STATUS + FOOT) * 3) throw new Error(`${raw}: unexpected height ${rawH}`);
  const left = (W - screenW) / 2 - bezel;
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:NY;src:url(${pathToFileURL(serifFile)});font-weight:100 900}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#151310}
h1{position:absolute;left:0;right:0;top:0;height:${top}px;margin:0;display:flex;flex-direction:column;justify-content:center;align-items:center;
  font:500 ${104 * u}px/1.14 NY,serif;color:#F6F0E2;letter-spacing:-0.005em;white-space:nowrap}
h1 b{display:block;font-weight:500}
h1 i{font-style:normal;color:#E9912D;margin-left:${14 * u}px;font-size:.62em;vertical-align:.42em;line-height:0}
.phone{position:absolute;left:${left}px;top:${top}px;width:${screenW}px;height:${screenH}px;border:${bezel}px solid #050403;border-radius:${55 * pt + bezel}px;box-shadow:0 0 0 ${3 * u}px #4A4238}
.screen{position:relative;width:100%;height:100%;overflow:hidden;border-radius:${55 * pt}px;background:#151310}
.screen img{position:absolute;left:0;top:${real ? 0 : STATUS * pt}px;width:100%;height:${rawH * k}px}
.status{position:absolute;inset:0 0 auto 0;height:${62 * pt}px;color:#F6F0E2;font:600 ${17 * pt}px/${62 * pt}px -apple-system,system-ui}
.time{position:absolute;left:${30 * pt}px;width:${80 * pt}px;text-align:center;top:${2 * pt}px}
.island{position:absolute;left:50%;top:${14 * pt}px;width:${125 * pt}px;height:${37 * pt}px;margin-left:${-62.5 * pt}px;border-radius:${19 * pt}px;background:#000}
.status svg{position:absolute;right:${32 * pt}px;top:${26 * pt}px;width:${68 * pt}px;height:${13 * pt}px;fill:#F6F0E2}
.home{position:absolute;left:50%;bottom:${8 * pt}px;width:${140 * pt}px;margin-left:${-70 * pt}px;height:${5 * pt}px;border-radius:${3 * pt}px;background:#F6F0E2}
</style>
<h1><b>${shot.headline[0]}</b><b>${shot.headline[1]}<i>&#10033;&#xFE0E;</i></b></h1>
<div class="phone"><div class="screen"><img src="${pathToFileURL(raw)}">
<div class="status"><span class="island"></span>${real ? '' : `<span class="time">${STATUS_TIME}</span>
<svg viewBox="0 0 68 13"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
<path d="M31 12l-2.6-3.1a4 4 0 0 1 5.2 0zM26.2 6.4a7.4 7.4 0 0 1 9.6 0l-1.4 1.7a5.2 5.2 0 0 0-6.8 0zM23.6 3.3a11.4 11.4 0 0 1 14.8 0L37 5a9.2 9.2 0 0 0-12 0z"/>
<rect x="42" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="#F6F0E2" stroke-opacity=".45"/><rect x="44" y="2.5" width="16" height="8" rx="2"/><rect x="66" y="4.5" width="1.6" height="4" rx=".8" fill-opacity=".5"/></svg>`}</div>
${real ? '' : '<div class="home"></div>'}</div></div>`;
}

async function compose() {
  const work = mkdtempSync(join(tmpdir(), 'marginalia-frames-'));
  const b = await browser();
  try {
    for (const size of SIZES) {
      mkdirSync(join(outDir, size.name), { recursive: true });
      const W = size.width * 3;
      const H = size.height * 3;
      await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
      for (const shot of SHOTS) {
        const raw = join(rawDir, size.name, `${shot.file}.png`);
        if (!existsSync(raw)) throw new Error(`Missing ${raw}`);
        const html = join(work, 'frame.html');
        writeFileSync(html, frame(size, shot, raw));
        await b.send('Page.navigate', { url: `${pathToFileURL(html)}?${size.name}-${shot.file}` });
        await sleep(300);
        await b.run(`new Promise((r) => document.readyState === 'complete' ? r() : addEventListener('load', r)).then(() => document.fonts.ready).then(() => document.images[0].decode())`);
        await sleep(300);
        const png = Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
        // PNG header: width, height, then colour type (2 = RGB, no alpha, which Apple requires).
        const [w, h, colour] = [png.readUInt32BE(16), png.readUInt32BE(20), png[25]];
        if (w !== W || h !== H || colour !== 2) throw new Error(`${shot.file}: got ${w}x${h}, colour type ${colour}; wanted ${W}x${H} RGB`);
        writeFileSync(join(outDir, size.name, `${shot.file}.png`), png);
        console.log(`composed ${size.name}/${shot.file} ${w}x${h}`);
      }
    }
  } finally {
    await b.close();
    rmSync(work, { recursive: true, force: true });
  }
}

if (!composeOnly) await capture();
await compose();
process.exit(0);
