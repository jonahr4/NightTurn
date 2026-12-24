// Shared capture plumbing for the App Store package: the real app (scripts/preview.mjs, a web build)
// in headless Chrome, with the demo library from appstore/package/seed/ standing in for the bundled
// seed while it builds, the clock pinned, and the app's catalogue requests (Open Library, Apple's
// iTunes Search, Google Books, their cover images) answered from a local cache so a rebuild shows the
// same covers and the same Discover shelves. The first run fills the cache from the real services.
//
// Nothing here changes the app. seed/library.json is put back as it was when the build finishes,
// even if the capture fails (and a leftover backup from a killed run is restored on the next one).
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const root = join(import.meta.dirname, '..');
export const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const serifFile = '/System/Library/Fonts/NewYork.ttf';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const STATUS = 62;
export const FOOT = 24;

const NET = join(root, 'appstore', 'package', 'raw', 'net');
const CATALOG_HOSTS = ['*://itunes.apple.com/*', '*://*.mzstatic.com/*', '*://openlibrary.org/*', '*://covers.openlibrary.org/*', '*://archive.org/*', '*://*.archive.org/*', '*://books.google.com/*', '*://www.googleapis.com/*', '*://books.googleusercontent.com/*'];

export async function browser() {
  const profile = mkdtempSync(join(tmpdir(), 'nightturn-appstore-'));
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
  const handlers = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) waiting.get(d.id)?.(d);
    else if (d.method === 'Runtime.exceptionThrown') console.warn('page exception:', d.params.exceptionDetails.exception?.description?.slice(0, 300));
    else handlers.get(d.method)?.(d.params);
  };
  // A browser that goes away fails the run; without this, whatever was waiting on it would wait for ever.
  let gone = false;
  ws.onclose = () => {
    gone = true;
    for (const answer of waiting.values()) answer({ error: { message: 'Chrome went away' } });
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (gone) return reject(new Error(`${method}: Chrome went away`));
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
  return { send, run, shot, close, on: (method, fn) => handlers.set(method, fn) };
}

/** Answers the app's catalogue requests from appstore/package/raw/net/, asking the real service the first time. */
async function cacheCatalog(b) {
  mkdirSync(NET, { recursive: true });
  const cors = [
    { name: 'Access-Control-Allow-Origin', value: '*' },
    { name: 'Access-Control-Allow-Headers', value: '*' },
    { name: 'Cross-Origin-Resource-Policy', value: 'cross-origin' },
  ];
  b.on('Fetch.requestPaused', async ({ requestId, request }) => {
    try {
      if (request.method === 'OPTIONS') {
        await b.send('Fetch.fulfillRequest', { requestId, responseCode: 204, responseHeaders: cors });
        return;
      }
      const key = createHash('sha1').update(request.url).digest('hex');
      const meta = join(NET, `${key}.json`);
      let m;
      if (existsSync(meta)) m = JSON.parse(readFileSync(meta, 'utf8'));
      else {
        const res = await fetch(request.url, { headers: { 'User-Agent': 'NightTurn-appstore-capture/1.0', Accept: request.headers?.Accept ?? '*/*' }, redirect: 'follow' });
        const body = Buffer.from(await res.arrayBuffer());
        m = { url: request.url, status: res.status, type: res.headers.get('content-type') || 'application/octet-stream' };
        writeFileSync(join(NET, `${key}.bin`), body);
        writeFileSync(meta, JSON.stringify(m));
      }
      const body = readFileSync(join(NET, `${key}.bin`));
      await b.send('Fetch.fulfillRequest', { requestId, responseCode: m.status, responseHeaders: [{ name: 'Content-Type', value: m.type }, ...cors], body: body.toString('base64') });
    } catch (e) {
      console.warn('catalogue request failed:', request.url, e.message);
      await b.send('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {});
    }
  });
  await b.send('Fetch.enable', { patterns: CATALOG_HOSTS.map((urlPattern) => ({ urlPattern, requestStage: 'Request' })) });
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

/** A browser on the app preview, sized like the device's screen minus the drawn status bar and home indicator.
 * Always captured at 3x, also for iPad (a 2x screen), so parts of the screen can be enlarged and stay sharp. */
export async function appBrowser(size, { port, clock }) {
  const b = await browser();
  const serif = `data:font/ttf;base64,${readFileSync(serifFile).toString('base64')}`;
  await b.send('Emulation.setDeviceMetricsOverride', { width: size.width, height: size.height - (size.status ?? STATUS) - (size.foot ?? FOOT), deviceScaleFactor: 3, mobile: true });
  await b.send('Emulation.setTimezoneOverride', { timezoneId: 'America/New_York' });
  await b.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await cacheCatalog(b);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${prepare})(${Date.parse(clock)}, ${JSON.stringify(serif)})` });
  const findScroller = `(t) => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (n.textContent.includes(t) && n.parentElement.getBoundingClientRect().width) break;
    if (!n) return null; let el = n.parentElement; let s = el.parentElement;
    while (s && !(s.scrollHeight > s.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
    return s ? [s, el] : null; }`;
  const p = {
    b,
    async see(text, tries = 240) {
      for (let i = 0; i < tries; i++) {
        if (await b.run(`!!document.body && document.body.innerText.includes(${JSON.stringify(text)})`)) return sleep(600);
        await sleep(250);
      }
      throw new Error(`Never saw "${text}". Page says:\n${(await b.run('document.body.innerText')).slice(0, 3000)}`);
    },
    async open(path, text) {
      await b.send('Page.navigate', { url: `http://localhost:${port}${path}` });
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
    async advance(ms) {
      await b.run(`__advance(${ms})`);
      await sleep(600);
    },
    /** Waits until every cover image on screen has loaded (or `ms` passes). */
    async covers(ms = 60_000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) {
        const pending = await b.run(`[...document.images].filter((i) => { const r = i.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && !(i.complete && i.naturalWidth); }).length`);
        if (!pending) break;
        await sleep(500);
      }
      await sleep(800);
    },
    /** The box from the line containing `from` to the line containing `to` (the nth match at or after it), in page points. */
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

/** Builds and serves the app with the demo library as its seed, runs `fn`, then puts the seed back. */
export async function serveWithDemo(port, fn) {
  const seed = join(root, 'seed', 'library.json');
  const backup = join(root, 'seed', 'library.json.appstore-backup');
  const demo = join(root, 'appstore', 'package', 'seed', 'library.json');
  if (existsSync(backup)) renameSync(backup, seed); // a killed run left the real seed aside
  copyFileSync(seed, backup);
  copyFileSync(demo, seed);
  const server = spawn(process.execPath, [join(root, 'scripts', 'preview.mjs')], { cwd: root, env: { ...process.env, PORT: String(port), EXPO_PUBLIC_INCLUDE_SEED: '1' } });
  let log = '';
  server.stdout.on('data', (d) => (log += d));
  server.stderr.on('data', (d) => (log += d));
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    renameSync(backup, seed);
  };
  try {
    console.log('Building the app preview with the demo library...');
    while (!log.includes(`localhost:${port}`)) {
      if (server.exitCode !== null) throw new Error(log.slice(-3000));
      await sleep(500);
    }
    restore(); // the build has the demo library baked in; the working tree goes back at once
    await fn();
  } finally {
    restore();
    server.kill();
  }
}
