// App Store mockups: three directions, one set of real screens.
//
//   npm run appstore:mockups                capture the app, then compose every direction
//   npm run appstore:mockups -- --compose   only re-compose from appstore/mockups/raw/
//
// Follows appstore/SCREENSHOTS-AND-MARKETING.md: lead with the reading timer, reading speed
// and getting better over time; show the graphs; a slight 3D device treatment; the app's own
// look. Every number on these images is on the captured screen, from the seed library (real
// reading). Nothing is drawn as data that the app did not draw.
//
// Capture works like scripts/appstore-screenshots.mjs: the real app (scripts/preview.mjs) in
// headless Chrome with the seed, clock pinned to the evening of the seed's last night. While
// capturing, the page position of each callout's text is recorded so direction "callout" can
// lift exactly that part of the screen out of the phone.
//
// Output: appstore/mockups/<direction>/<size>/<shot>.png (opaque RGB, App Store sizes) and
// appstore/mockups/<direction>/index.html (the set side by side, for looking at).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The app's name, everywhere on the mockups. */
const APP_NAME = 'NightTurn';

const root = join(import.meta.dirname, '..');
const base = join(root, 'appstore', 'mockups');
const rawDir = join(base, 'raw');
const composeOnly = process.argv.includes('--compose');
const PORT = 8124;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const serifFile = '/System/Library/Fonts/NewYork.ttf';
const CLOCK = '2026-12-05T22:40:00-05:00';
const STATUS_TIME = '10:40';
const SIZES = [
  { name: 'iphone-6.3', width: 402, height: 874 }, // 1206 x 2622, the size Apple requires
  { name: 'iphone-6.9', width: 440, height: 956 }, // 1320 x 2868
];
const STATUS = 62;
const FOOT = 24;
const MIN = 60_000;
const TARGET_DATE = '2026-12-13';
const C = { bg: '#151310', raised: '#2A2621', ink: '#F6F0E2', dim: '#ADA392', accent: '#E9912D', paper: '#F4EFE4', paperInk: '#221D16', paperDim: '#655C4D' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Store order: timer first, then speed, then improvement, then the rest.
// `callout` names text on the screen; its block is what direction "callout" lifts out.
const SHOTS = [
  {
    file: '01-timer',
    headline: ['Time your reading,', 'ten pages a lap'],
    callout: { text: 'Lap', pad: [0, 0], whole: 'lap' },
    at: 6,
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
      await sleep(5500);
      await p.advance(8 * MIN + 41_000);
    },
  },
  {
    file: '02-faster',
    headline: ['See how much', 'faster you read'],
    callout: { text: 'faster than when you started', below: 150 },
    at: 1,
    capture: async (p) => p.open('/progress?view=speed', 'Records'),
  },
  {
    file: '03-months',
    headline: ['Faster,', 'month by month'],
    callout: { text: 'Pages a minute. Taller is faster.', above: 40, below: 228 },
    at: 2,
    capture: async (p) => {
      await p.open('/progress?view=speed', 'Records');
      await p.scrollTo('Pages a minute. Taller is faster.', 70);
    },
  },
  {
    file: '04-sessions',
    headline: ['Every session', 'against your best'],
    callout: { text: 'Your latest session', below: 200 },
    at: 3,
    capture: async (p) => {
      await p.open('/progress?view=speed', 'Records');
      await p.scrollTo('Records', 0);
    },
  },
  {
    file: '05-finish',
    headline: ['Know when', 'you will finish'],
    callout: { text: 'Your time in this book', below: 110 },
    at: 4,
    capture: async (p) => {
      // The seed's own finish date has passed; set a new one, in this throwaway browser only.
      await p.open('/book/b1', 'Finish line');
      await p.setDate('Finish by', TARGET_DATE);
      await p.scrollTo('Your time in this book', 120);
    },
  },
  {
    file: '06-tonight',
    headline: ['A little more', 'every night'],
    callout: { text: 'Pages today', above: 50, below: 120 },
    at: 5,
    capture: async (p) => p.open('/', 'Tonight'),
  },
];

async function browser() {
  const profile = mkdtempSync(join(tmpdir(), 'nightturn-mockups-'));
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

async function capture() {
  const server = spawn(process.execPath, [join(root, 'scripts', 'preview.mjs')], { cwd: root, env: { ...process.env, PORT: String(PORT), EXPO_PUBLIC_INCLUDE_SEED: '1' } });
  let log = '';
  server.stdout.on('data', (d) => (log += d));
  server.stderr.on('data', (d) => (log += d));
  const spots = {};
  try {
    console.log('Building the app preview...');
    while (!log.includes(`localhost:${PORT}`)) {
      if (server.exitCode !== null) throw new Error(log.slice(-3000));
      await sleep(500);
    }
    const serif = `data:font/ttf;base64,${readFileSync(serifFile).toString('base64')}`;
    for (const size of SIZES) {
      const b = await browser();
      spots[size.name] = {};
      try {
        mkdirSync(join(rawDir, size.name), { recursive: true });
        await b.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height - STATUS - FOOT, deviceScaleFactor: 3, mobile: true });
        await b.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
        await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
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
          /** Scroll the main scroller so `text` sits `gap` points below the top. */
          async scrollTo(text, gap = 0) {
            const ok = await b.run(`(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
              while ((n = w.nextNode())) if (n.textContent.includes(${JSON.stringify(text)})) break;
              if (!n) return false;
              let el = n.parentElement; let s = el.parentElement;
              while (s && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
              if (!s) return false;
              s.scrollTop += el.getBoundingClientRect().top - s.getBoundingClientRect().top - ${gap}; return true; })()`);
            if (!ok) throw new Error(`Could not scroll to "${text}"`);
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
        };
        for (const shot of [...SHOTS].sort((x, y) => x.at - y.at)) {
          await shot.capture(p);
          await b.run('document.fonts.ready.then(() => document.activeElement?.blur())');
          await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
          await sleep(1500);
          const c = shot.callout;
          spots[size.name][shot.file] = await b.run(`(() => { const want = ${JSON.stringify(c.text)}; const nth = ${c.nth || 0}; let seen = 0;
            const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
            while ((n = w.nextNode())) {
              if (!n.textContent.includes(want)) continue;
              const r = n.parentElement.getBoundingClientRect();
              if (r.bottom < 0 || r.top > innerHeight || !r.width) continue;
              if (seen++ < nth) continue;
              return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
            }
            return null; })()`);
          const { data } = await b.send('Page.captureScreenshot', { format: 'png' });
          writeFileSync(join(rawDir, size.name, `${shot.file}.png`), Buffer.from(data, 'base64'));
          console.log(`captured ${size.name}/${shot.file}`, spots[size.name][shot.file] ? '' : '(callout text not on screen)');
        }
      } finally {
        await b.close();
      }
    }
    writeFileSync(join(rawDir, 'callouts.json'), JSON.stringify(spots, null, 1) + '\n');
  } finally {
    server.kill();
  }
}

// ---- composition

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** The phone: bezel, the screen with a drawn status bar and home indicator. Sized in final pixels. */
function phone(size, raw, screenW) {
  const k = screenW / (size.width * 3); // final pixels per capture pixel
  const pt = 3 * k;
  const bezel = 13 * pt;
  const rawH = (size.height - STATUS - FOOT) * 3;
  const screenH = size.height * 3 * k;
  return {
    width: screenW + bezel * 2,
    height: screenH + bezel * 2,
    pt,
    html: `<div class="phone" style="width:${screenW}px;height:${screenH}px;border:${bezel}px solid #050403;border-radius:${55 * pt + bezel}px;box-shadow:0 0 0 ${1.2 * pt}px #4A4238 inset, 0 0 0 ${1.2 * pt}px #4A4238">
<div class="screen" style="border-radius:${55 * pt}px"><img src="${pathToFileURL(raw)}" style="top:${STATUS * pt}px;height:${rawH * k}px">
<div class="status" style="height:${62 * pt}px;font:600 ${17 * pt}px/${62 * pt}px -apple-system,system-ui"><span class="time" style="left:${30 * pt}px;width:${80 * pt}px;top:${2 * pt}px">${STATUS_TIME}</span>
<span class="island" style="top:${14 * pt}px;width:${125 * pt}px;height:${37 * pt}px;margin-left:${-62.5 * pt}px;border-radius:${19 * pt}px"></span>
<svg viewBox="0 0 68 13" style="right:${32 * pt}px;top:${26 * pt}px;width:${68 * pt}px;height:${13 * pt}px"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="6" width="3" height="6" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/>
<path d="M31 12l-2.6-3.1a4 4 0 0 1 5.2 0zM26.2 6.4a7.4 7.4 0 0 1 9.6 0l-1.4 1.7a5.2 5.2 0 0 0-6.8 0zM23.6 3.3a11.4 11.4 0 0 1 14.8 0L37 5a9.2 9.2 0 0 0-12 0z"/>
<rect x="42" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="#F6F0E2" stroke-opacity=".45"/><rect x="44" y="2.5" width="16" height="8" rx="2"/><rect x="66" y="4.5" width="1.6" height="4" rx=".8" fill-opacity=".5"/></svg></div>
<div class="home" style="bottom:${8 * pt}px;width:${140 * pt}px;margin-left:${-70 * pt}px;height:${5 * pt}px;border-radius:${3 * pt}px"></div></div></div>`,
  };
}

const PHONE_CSS = `.phone{position:relative;box-sizing:content-box;background:#050403}
.screen{position:relative;width:100%;height:100%;overflow:hidden;background:${C.bg}}
.screen img{position:absolute;left:0;width:100%}
.status{position:absolute;inset:0 0 auto 0;color:${C.ink}}
.time{position:absolute;text-align:center}
.island{position:absolute;left:50%;background:#000}
.status svg{position:absolute;fill:${C.ink}}
.home{position:absolute;left:50%;background:${C.ink}}`;

function page(W, H, bg, body, css) {
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:NY;src:url(${pathToFileURL(serifFile)});font-weight:100 900}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:${bg}}
${PHONE_CSS}
${css}
</style>${body}`;
}

const star = '<i class="star">&#10033;&#xFE0E;</i>';

// Direction 1, "tilt": the phone turned a few degrees in 3D under a warm glow, headline above.
function tilt(size, shot, raw, i) {
  const W = size.width * 3, H = size.height * 3, u = W / 1206;
  const top = 540 * u;
  const ph = phone(size, raw, W * 0.7);
  const side = i % 2 ? 1 : -1;
  const css = `h1{position:absolute;left:0;right:0;top:${150 * u}px;margin:0;text-align:center;font:500 ${100 * u}px/1.14 NY,serif;color:${C.ink};letter-spacing:-0.01em}
h1 b{display:block;font-weight:500;white-space:nowrap}
.star{font-style:normal;color:${C.accent};margin-left:${12 * u}px;font-size:.6em;vertical-align:.45em;line-height:0}
.glow{position:absolute;left:50%;top:${top + ph.height * 0.35}px;width:${W * 1.3}px;height:${W * 1.3}px;margin:${-W * 0.65}px 0 0 ${-W * 0.65}px;background:radial-gradient(closest-side, rgba(233,145,45,.20), rgba(233,145,45,0))}
.stage{position:absolute;left:0;right:0;top:${top}px;perspective:${3600 * u}px;display:flex;justify-content:center}
.tilt{transform:rotateY(${side * 13}deg) rotateX(5deg) rotateZ(${side * -1.2}deg);transform-style:preserve-3d;border-radius:${60 * ph.pt}px;
  box-shadow:${side * -60 * u}px ${90 * u}px ${140 * u}px rgba(0,0,0,.65), ${side * -14 * u}px ${20 * u}px ${30 * u}px rgba(0,0,0,.5)}`;
  return page(W, H, C.bg, `<div class="glow"></div><h1><b>${esc(shot.headline[0])}</b><b>${esc(shot.headline[1])}${star}</b></h1>
<div class="stage"><div class="tilt">${ph.html}</div></div>`, css);
}

// Direction 2, "callout": a big phone running off the bottom, with the line that matters
// lifted out of the screen, larger, floating above it.
function callout(size, shot, raw, i, spots) {
  const W = size.width * 3, H = size.height * 3, u = W / 1206;
  const top = 520 * u;
  const ph = phone(size, raw, W * 0.8);
  const spot = spots?.[size.name]?.[shot.file];
  let lift = '';
  if (spot) {
    const c = shot.callout;
    const y0 = Math.max(0, spot.top - (c.above ?? 18));
    const y1 = Math.min(size.height - STATUS - FOOT, spot.top + (c.below ?? 120));
    const scale = 1.12;
    const w = size.width * ph.pt * scale; // full screen width, enlarged
    const h = (y1 - y0) * ph.pt * scale;
    const left = (W - w) / 2;
    const screenTop = top + 13 * ph.pt + STATUS * ph.pt; // where capture y=0 lands on the phone
    const y = screenTop + y0 * ph.pt - (h - (y1 - y0) * ph.pt) / 2;
    lift = `<div class="lift" style="left:${left}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${22 * u}px">
<img src="${pathToFileURL(raw)}" style="width:${w}px;top:${-y0 * ph.pt * scale}px"></div>`;
  }
  const css = `h1{position:absolute;left:${90 * u}px;right:${60 * u}px;top:${150 * u}px;margin:0;font:500 ${96 * u}px/1.12 NY,serif;color:${C.ink};letter-spacing:-0.01em}
h1 b{display:block;font-weight:500;white-space:nowrap}
.star{font-style:normal;color:${C.accent};margin-left:${12 * u}px;font-size:.6em;vertical-align:.45em;line-height:0}
.stage{position:absolute;left:0;right:0;top:${top}px;perspective:${4200 * u}px;display:flex;justify-content:center}
.tilt{transform:rotateX(9deg) rotateY(${i % 2 ? 4 : -4}deg);transform-origin:50% 0;border-radius:${60 * ph.pt}px;box-shadow:0 ${60 * u}px ${120 * u}px rgba(0,0,0,.6)}
.veil{position:absolute;left:0;right:0;top:${top}px;bottom:0;background:linear-gradient(rgba(21,19,16,0) 0, rgba(21,19,16,.0) 30%, rgba(21,19,16,.35) 100%)}
.lift{position:absolute;overflow:hidden;background:${C.bg};outline:${2 * u}px solid rgba(233,145,45,.55);
  box-shadow:0 ${50 * u}px ${110 * u}px rgba(0,0,0,.75), 0 ${10 * u}px ${24 * u}px rgba(0,0,0,.5);transform:rotate(${i % 2 ? 1 : -1}deg)}
.lift img{position:absolute;left:0}`;
  return page(W, H, C.bg, `<h1><b>${esc(shot.headline[0])}</b><b>${esc(shot.headline[1])}${star}</b></h1>
<div class="stage"><div class="tilt">${ph.html}</div></div><div class="veil"></div>${lift}`, css);
}

// Direction 3, "paper": cream paper, dark ink type, the dark phone standing on it like a
// book on a table. Stands out among dark store pages; the first frame carries the name.
function paper(size, shot, raw, i) {
  const W = size.width * 3, H = size.height * 3, u = W / 1206;
  const top = (i === 0 ? 660 : 540) * u;
  const ph = phone(size, raw, W * (i === 0 ? 0.68 : 0.7));
  const side = i % 2 ? -1 : 1;
  const name = i === 0
    ? `<div class="name"><svg viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="230" fill="${C.bg}"/>${ICON_PATHS}</svg><span>${esc(APP_NAME)}</span></div>`
    : '';
  const css = `h1{position:absolute;left:0;right:0;top:${(i === 0 ? 300 : 160) * u}px;margin:0;text-align:center;font:500 ${98 * u}px/1.14 NY,serif;color:${C.paperInk};letter-spacing:-0.01em}
h1 b{display:block;font-weight:500;white-space:nowrap}
.star{font-style:normal;color:#C46A12;margin-left:${12 * u}px;font-size:.6em;vertical-align:.45em;line-height:0}
.name{position:absolute;left:0;right:0;top:${120 * u}px;display:flex;align-items:center;justify-content:center;gap:${22 * u}px;font:500 ${54 * u}px NY,serif;color:${C.paperInk}}
.name svg{width:${100 * u}px;height:${100 * u}px}
.stage{position:absolute;left:0;right:0;top:${top}px;perspective:${3400 * u}px;display:flex;justify-content:center}
.tilt{transform:rotateY(${side * 11}deg) rotateX(4deg);border-radius:${60 * ph.pt}px;
  box-shadow:${side * -50 * u}px ${80 * u}px ${120 * u}px rgba(60,40,20,.38), ${side * -10 * u}px ${16 * u}px ${24 * u}px rgba(60,40,20,.3)}`;
  return page(W, H, C.paper, `${name}<h1><b>${esc(shot.headline[0])}</b><b>${esc(shot.headline[1])}${star}</b></h1>
<div class="stage"><div class="tilt">${ph.html}</div></div>`, css);
}

// The app icon's shapes (assets/icon.png, "moon over the book"), for the paper hero frame.
const ICON_PATHS = `<path d="M642.5 349.9C615.5 413.0 547.1 447.8 480.2 432.4C413.2 417.0 366.9 355.8 370.2 287.2C373.5 218.6 425.4 162.1 493.5 153.2C446.9 196.6 440.7 268.1 479.2 318.9C517.6 369.6 588.2 383.0 642.5 349.9Z" fill="#E9912D"/><path d="M498.0 566.0C396.5 534.4 295.0 504.0 208.0 504.0L208.0 706.0C295.0 706.0 396.5 736.4 498.0 768.0Z" fill="#F6F0E2"/><path d="M526.0 566.0C627.5 534.4 729.0 504.0 816.0 504.0L816.0 706.0C729.0 706.0 627.5 736.4 526.0 768.0Z" fill="#F6F0E2"/>`;

const DIRECTIONS = {
  tilt: { title: 'Tilt', idea: 'The phone turned a few degrees in 3D under a soft orange glow, the headline above. The calmest of the three, closest to the app itself.', frame: tilt },
  callout: { title: 'Callout', idea: 'A large phone running off the bottom, with the one line that matters (your pace, your month, your finish date) lifted out of the screen, bigger, floating over it. Leads hardest with the numbers.', frame: callout },
  paper: { title: 'Paper', idea: 'Cream paper and dark ink type with the dark phone standing on it like a book on a table. Different from most dark store pages; the first frame carries the icon and name.', frame: paper },
};

async function compose() {
  const spotsFile = join(rawDir, 'callouts.json');
  const spots = existsSync(spotsFile) ? JSON.parse(readFileSync(spotsFile, 'utf8')) : {};
  const work = mkdtempSync(join(tmpdir(), 'nightturn-frames-'));
  const b = await browser();
  try {
    for (const [dir, d] of Object.entries(DIRECTIONS)) {
      for (const size of SIZES) {
        const out = join(base, dir, size.name);
        mkdirSync(out, { recursive: true });
        const W = size.width * 3, H = size.height * 3;
        await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
        for (const [i, shot] of SHOTS.entries()) {
          const raw = join(rawDir, size.name, `${shot.file}.png`);
          if (!existsSync(raw)) throw new Error(`Missing ${raw}; run without --compose first`);
          const html = join(work, `${dir}.html`);
          writeFileSync(html, d.frame(size, shot, raw, i, spots));
          await b.send('Page.navigate', { url: `${pathToFileURL(html)}?${dir}-${size.name}-${shot.file}` });
          await sleep(300);
          await b.run(`new Promise((r) => document.readyState === 'complete' ? r() : addEventListener('load', r)).then(() => document.fonts.ready).then(() => Promise.all([...document.images].map((i) => i.decode())))`);
          await sleep(300);
          const png = Buffer.from((await b.send('Page.captureScreenshot', { format: 'png' })).data, 'base64');
          const [w, h, colour] = [png.readUInt32BE(16), png.readUInt32BE(20), png[25]];
          if (w !== W || h !== H || colour !== 2) throw new Error(`${dir}/${shot.file}: got ${w}x${h}, colour type ${colour}; wanted ${W}x${H} RGB`);
          writeFileSync(join(out, `${shot.file}.png`), png);
        }
        console.log(`composed ${dir}/${size.name}`);
      }
      writeFileSync(join(base, dir, 'index.html'), `<!doctype html><meta charset="utf-8"><title>${esc(APP_NAME)} mockups: ${d.title}</title>
<style>body{margin:0;padding:40px;background:#0c0b09;color:${C.ink};font:16px -apple-system,system-ui}h1{font:500 32px NY,Georgia,serif}p{max-width:60em;color:${C.dim}}
.row{display:flex;gap:24px;overflow-x:auto;padding:12px 0}.row img{height:640px;border-radius:12px}</style>
<h1>${esc(APP_NAME)}: ${d.title}</h1><p>${esc(d.idea)}</p>
<div class="row">${SHOTS.map((s) => `<img src="iphone-6.9/${s.file}.png" alt="${esc(s.headline.join(' '))}">`).join('')}</div>\n`);
    }
  } finally {
    await b.close();
    rmSync(work, { recursive: true, force: true });
  }
}

if (!composeOnly) await capture();
await compose();
process.exit(0);
