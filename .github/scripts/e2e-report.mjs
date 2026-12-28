// Turn e2e-results/ (written by .maestro/run.sh or run-ios.sh) into a report:
//   e2e-results/index.html   the results page: every flow, its steps, screenshots and video
//   e2e-results/summary.md   the same in Markdown, for the GitHub Actions job summary
// No dependencies, so it runs after node_modules is gone.
//   node .github/scripts/e2e-report.mjs [e2e-results]
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const out = process.argv[2] ?? join(root, 'e2e-results');
const flowsDir = join(root, '.maestro');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const md = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const secs = (ms) => (ms >= 60000 ? `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s` : `${(ms / 1000).toFixed(1)}s`);
const list = (dir, ext) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(ext)).sort() : []);
// Every file under dir (any depth), as paths relative to dir. Maestro nests its output
// differently between versions (maestro/<flow>/commands.json, takeScreenshot/, screenshots/).
const walk = (dir) => (existsSync(dir)
  ? readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath ?? e.path, e.name))).sort()
  : []);

function order() {
  const config = readFileSync(join(flowsDir, 'config.yaml'), 'utf8');
  return [...config.matchAll(/^ {2}- (.+)\.yaml$/gm)].map((m) => m[1]);
}

// The comment block at the top of a flow file is its description.
function describe(flow) {
  const file = join(flowsDir, `${flow}.yaml`);
  if (!existsSync(file)) return '';
  const lines = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.startsWith('#')) break;
    lines.push(line.replace(/^#\s?/, ''));
  }
  return lines.join(' ');
}

function selector(s) {
  if (!s) return '';
  return s.textRegex ?? s.idRegex ?? s.text ?? s.id ?? JSON.stringify(s);
}

// One readable line per Maestro command.
function step(command) {
  const [kind, c] = Object.entries(command)[0];
  switch (kind) {
    case 'launchAppCommand': return c.clearState ? 'Launch the app from a fresh install' : 'Launch the app';
    case 'tapOnElement': return `${c.longPress ? 'Press and hold' : 'Tap'} "${selector(c.selector)}"`;
    case 'tapOnPoint': case 'tapOnPointV2Command': return `Tap at ${c.point ?? `${c.x},${c.y}`}`;
    case 'inputTextCommand': return `Type "${c.text}"`;
    case 'assertConditionCommand': {
      const cond = c.condition ?? {};
      if (cond.visible) return `See "${selector(cond.visible)}"${c.timeout ? ` (wait up to ${Number(c.timeout) / 1000}s)` : ''}`;
      if (cond.notVisible) return `Don't see "${selector(cond.notVisible)}"`;
      return 'Check a condition';
    }
    case 'swipeCommand': return `Swipe ${String(c.direction ?? '').toLowerCase()}`.trim();
    case 'scrollUntilVisible': return `Scroll until "${selector(c.selector)}" shows`;
    case 'pressKeyCommand': return `Press ${c.code ?? 'a key'}`;
    case 'hideKeyboardCommand': return 'Hide the keyboard';
    case 'eraseTextCommand': return 'Clear the text field';
    case 'backPressCommand': return 'Press Back';
    case 'repeatCommand': return c.condition?.notVisible ? `Repeat until "${selector(c.condition.notVisible)}" shows` : 'Repeat';
    case 'waitForAnimationToEndCommand': return 'Wait for the screen to settle';
    case 'takeScreenshotCommand': return `Screenshot "${c.path}"`;
    case 'runFlowCommand': {
      const when = c.condition?.visible ? ` if "${selector(c.condition.visible)}" shows` : c.condition?.notVisible ? ` if "${selector(c.condition.notVisible)}" is not there` : c.condition?.platform ? ` on ${{ ANDROID: 'Android', IOS: 'iPhone' }[c.condition.platform] ?? c.condition.platform}` : '';
      return `Run ${c.sourceDescription ?? 'a shared step'}${when}`;
    }
    default: return kind.replace(/Command$/, '');
  }
}

const HIDDEN = new Set(['defineVariablesCommand', 'applyConfigurationCommand']);

function readFlow(flow) {
  const dir = join(out, flow);
  const flowResult = { flow, description: describe(flow), ran: existsSync(dir), steps: [], screenshots: [], videos: [] };
  if (!flowResult.ran) return flowResult;
  const result = existsSync(join(dir, 'result.txt')) ? readFileSync(join(dir, 'result.txt'), 'utf8') : '';
  flowResult.exit = Number(/exit=(\d+)/.exec(result)?.[1] ?? 1);
  flowResult.seconds = Number(/seconds=(\d+)/.exec(result)?.[1] ?? 0);
  const junit = existsSync(join(dir, 'junit.xml')) ? readFileSync(join(dir, 'junit.xml'), 'utf8') : '';
  flowResult.failure = /<failure[^>]*>([\s\S]*?)<\/failure>/.exec(junit)?.[1]?.trim()
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const maestroFiles = walk(join(dir, 'maestro'));
  const found = maestroFiles.find((f) => f.endsWith('commands.json'));
  const commands = found && join(dir, 'maestro', found);
  if (commands) {
    for (const { command, metadata } of JSON.parse(readFileSync(commands, 'utf8'))) {
      const kind = Object.keys(command)[0];
      if (HIDDEN.has(kind)) continue;
      flowResult.steps.push({
        // The step as it ran, with ${...} filled in, when Maestro recorded that.
        text: step(metadata.evaluatedCommand ?? command),
        status: metadata.status,
        ms: metadata.duration ?? 0,
        depth: metadata.depth ?? 0,
        error: metadata.error?.message,
      });
    }
  }
  const base = (f) => f.split('/').pop().replace(/\.png$/, '');
  const taken = maestroFiles.filter((f) => f.endsWith('.png') && !f.split('/').includes('screenshots'));
  const atFailure = maestroFiles.filter((f) => f.endsWith('.png') && f.split('/').includes('screenshots'));
  const own = list(join(dir, 'screenshots'), '.png');
  flowResult.screenshots = [
    ...[...own.filter((f) => f !== 'zz-end-of-flow.png').map((f) => `screenshots/${f}`), ...taken.map((f) => `maestro/${f}`)]
      .sort((a, b) => base(a).localeCompare(base(b)))
      .map((f) => ({ path: `${flow}/${f}`, name: base(f) })),
    ...atFailure.map((f) => ({ path: `${flow}/maestro/${f}`, name: `at the failure: ${base(f)}` })),
    ...(own.includes('zz-end-of-flow.png') ? [{ path: `${flow}/screenshots/zz-end-of-flow.png`, name: 'end of flow' }] : []),
  ];
  const log = (name) => maestroFiles.find((f) => f.endsWith(name));
  flowResult.logs = { maestro: log('maestro.log'), device: log('device-logcat.txt') ?? log('device.log') };
  flowResult.videos = list(join(dir, 'video'), '.mp4').map((f) => `${flow}/video/${f}`);
  flowResult.passed = flowResult.exit === 0;
  return flowResult;
}

const flows = order().map(readFlow);
const ran = flows.filter((f) => f.ran);
const passed = ran.filter((f) => f.passed).length;
const failed = ran.length - passed;
const total = ran.reduce((s, f) => s + f.seconds, 0);
const icon = (f) => (!f.ran ? '⚪' : f.passed ? '✅' : '❌');
const label = (f) => (!f.ran ? 'did not run' : f.passed ? 'passed' : 'failed');
const statusIcon = { COMPLETED: '✓', FAILED: '✗', SKIPPED: '–', RUNNING: '…' };
// Why this run happened, in words (set by e2e.yml and e2e-ios.yml).
const why = process.env.E2E_WHY ?? '';
// What the flows ran on, and the artifact this report goes into (the iPhone job sets both).
const device = process.env.E2E_DEVICE ?? 'Android emulator (API 34)';
const artifact = process.env.E2E_ARTIFACT ?? 'e2e-report';
const machine = /simulator/i.test(device) ? 'simulator' : 'emulator';
const title = machine === 'simulator' ? 'End to end on iPhone' : 'End to end';
const run = process.env.GITHUB_SERVER_URL && process.env.GITHUB_RUN_ID
  ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}` : '';

// ---- Markdown, for the job summary
// A run where some flows never started is not a pass, even if every flow that ran passed.
const missing = flows.length - ran.length;
const headline = failed ? `❌ ${failed} of ${flows.length} flows failed${missing ? `, ${missing} did not run` : ''}` : missing ? `⚠️ ${passed} passed, ${missing} of ${flows.length} did not run` : `✅ all ${flows.length} flows passed`;
let m = `## ${title}: ${headline}\n\n`;
m += `${why ? `${why}. ` : ''}${device}, release build of this commit, ${secs(total * 1000)} of flows.`;
if (ran.length < flows.length) m += ` **${flows.length - ran.length} flow(s) did not run** (the ${machine} or an earlier step failed).`;
m += '\n\n| | Flow | What it checks | Time | Steps | Screenshots | Video |\n|---|---|---|---|---|---|---|\n';
for (const f of flows) {
  const done = f.steps.filter((s) => s.status !== 'FAILED').length;
  m += `| ${icon(f)} | **${f.flow}** | ${md(f.description)} | ${f.ran ? secs(f.seconds * 1000) : ''} | ${f.ran ? `${done}/${f.steps.length}` : ''} | ${f.screenshots.length} | ${f.videos.length ? `${f.videos.length} part${f.videos.length > 1 ? 's' : ''}` : 'none'} |\n`;
}
for (const f of flows.filter((x) => x.ran)) {
  m += `\n<details${f.passed ? '' : ' open'}><summary>${icon(f)} <b>${esc(f.flow)}</b>: ${label(f)} in ${secs(f.seconds * 1000)}${f.failure ? `: ${esc(f.failure)}` : ''}</summary>\n\n`;
  m += '| | Step | Time |\n|---|---|---|\n';
  for (const s of f.steps) {
    m += `| ${statusIcon[s.status] ?? s.status} | ${'&nbsp;&nbsp;&nbsp;&nbsp;'.repeat(s.depth)}${md(s.text)}${s.error ? ` **${md(s.error)}**` : ''} | ${s.status === 'SKIPPED' ? 'skipped' : secs(s.ms)} |\n`;
  }
  m += '\n</details>\n';
}
m += '\nScreenshots, videos and the full results page (`index.html`) are in the **' + artifact + '** artifact below.\n';
writeFileSync(join(out, 'summary.md'), m);

// ---- HTML, the results page
const css = `body{font:15px/1.45 -apple-system,system-ui,sans-serif;background:#151310;color:#F6F0E2;margin:0;padding:32px;max-width:1200px}
h1{font-size:26px;margin:0 0 4px}h2{font-size:20px;margin:0}a{color:#E9912D}.dim{color:#ADA392}
table{border-collapse:collapse;width:100%;margin:12px 0}td,th{border-bottom:1px solid #2A2621;padding:6px 8px;text-align:left;vertical-align:top}
.flow{background:#2A2621;border-radius:14px;padding:20px;margin:24px 0}.pass{color:#7FC48A}.fail{color:#FF7A6B}.skip{color:#ADA392}
.shots{display:flex;gap:12px;overflow-x:auto;padding:8px 0}.shots figure{margin:0;flex:none}.shots img{height:420px;border-radius:10px;border:1px solid #3a352e}
figcaption{font-size:13px;color:#ADA392;margin-top:4px}video{height:480px;border-radius:10px;margin-right:12px;background:#000}.err{color:#FF7A6B;font-weight:600}`;
let h = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)} results</title><style>${css}</style><body>`;
h += `<h1>${esc(title)}: <span class="${failed || missing ? 'fail' : 'pass'}">${esc(headline.replace(/^\S+ /, ''))}</span></h1>`;
h += `<p class="dim">${why ? `${esc(why)}. ` : ''}${esc(device)}, release build${process.env.GITHUB_SHA ? ` of ${esc(process.env.GITHUB_SHA.slice(0, 7))}` : ''}. ${secs(total * 1000)} of flows. ${new Date().toISOString().replace('T', ' ').slice(0, 16)} UTC${run ? `. <a href="${run}">The run on GitHub</a>` : ''}</p>`;
h += '<table><tr><th></th><th>Flow</th><th>What it checks</th><th>Time</th><th>Steps</th></tr>';
for (const f of flows) {
  h += `<tr><td>${icon(f)}</td><td><a href="#${esc(f.flow)}">${esc(f.flow)}</a></td><td>${esc(f.description)}</td><td>${f.ran ? secs(f.seconds * 1000) : ''}</td><td>${f.ran ? `${f.steps.filter((s) => s.status !== 'FAILED').length}/${f.steps.length}` : 'did not run'}</td></tr>`;
}
h += '</table>';
for (const f of flows) {
  h += `<section class="flow" id="${esc(f.flow)}"><h2>${icon(f)} ${esc(f.flow)} <span class="${!f.ran ? 'skip' : f.passed ? 'pass' : 'fail'}">${label(f)}</span>${f.ran ? ` <span class="dim">in ${secs(f.seconds * 1000)}</span>` : ''}</h2>`;
  h += `<p class="dim">${esc(f.description)}</p>`;
  if (f.failure) h += `<p class="err">${esc(f.failure)}</p>`;
  if (f.videos.length) h += `<div>${f.videos.map((v) => `<video controls preload="metadata" src="${esc(v)}"></video>`).join('')}</div>`;
  else if (f.ran) h += `<p class="dim">No video (the ${machine} did not record this flow).</p>`;
  if (f.screenshots.length) h += `<div class="shots">${f.screenshots.map((s) => `<figure><a href="${esc(s.path)}"><img loading="lazy" src="${esc(s.path)}" alt="${esc(s.name)}"></a><figcaption>${esc(s.name)}</figcaption></figure>`).join('')}</div>`;
  if (f.steps.length) {
    h += '<table><tr><th></th><th>Step</th><th>Time</th></tr>';
    for (const s of f.steps) {
      const cls = s.status === 'COMPLETED' ? 'pass' : s.status === 'FAILED' ? 'fail' : 'skip';
      h += `<tr><td class="${cls}">${statusIcon[s.status] ?? esc(s.status)}</td><td style="padding-left:${8 + s.depth * 24}px">${esc(s.text)}${s.error ? ` <span class="err">${esc(s.error)}</span>` : ''}</td><td>${s.status === 'SKIPPED' ? 'skipped' : secs(s.ms)}</td></tr>`;
    }
    h += '</table>';
  }
  if (f.ran) {
    const links = [
      f.logs?.maestro && `<a href="${esc(f.flow)}/maestro/${esc(f.logs.maestro)}">maestro.log</a>`,
      f.logs?.device && `<a href="${esc(f.flow)}/maestro/${esc(f.logs.device)}">device log</a>`,
      `<a href="${esc(f.flow)}/junit.xml">junit.xml</a>`,
    ].filter(Boolean);
    h += `<p class="dim">Logs: ${links.join(' · ')}</p>`;
  }
  h += '</section>';
}
h += '</body></html>\n';
writeFileSync(join(out, 'index.html'), h);

console.log(`${passed} passed, ${failed} failed, ${flows.length - ran.length} did not run`);
