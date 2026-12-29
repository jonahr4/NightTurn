// The Maestro flows (.maestro/) only run on an Android emulator and an iPhone simulator in CI, about
// half an hour a run or more.
// These checks catch in a second what would otherwise fail there: a flow that is not valid YAML,
// a step Maestro does not have, a shared step that is missing, and above all a flow still looking
// for words the app no longer shows (a renamed button, a reworded heading).
import { describe, expect, test } from '@jest/globals';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';

const root = path.join(__dirname, '..');
const dir = path.join(root, '.maestro');
const read = (file: string) => fs.readFileSync(file, 'utf8');

type Step = Record<string, unknown> | string;
type Flow = { name: string; appId: string; steps: Step[]; text: string };

function load(name: string): Flow {
  const text = read(path.join(dir, name));
  const docs = yaml.loadAll(text) as unknown[];
  if (docs.length !== 2) throw new Error(`${name}: expected a header and a list of steps, got ${docs.length} YAML documents`);
  const [head, steps] = docs as [{ appId: string }, Step[]];
  return { name, appId: head.appId, steps, text };
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yaml') && f !== 'config.yaml').sort();
const flows = new Map(files.map((f) => [f, load(f)]));
const config = yaml.load(read(path.join(dir, 'config.yaml'))) as { flows: string[]; executionOrder?: { continueOnFailure?: boolean } };

/** Every step, including the ones nested in runFlow `commands` and repeat blocks. */
function walk(steps: Step[], visit: (kind: string, arg: unknown) => void) {
  for (const step of steps) {
    if (typeof step === 'string') {
      visit(step, null);
      continue;
    }
    const entries = Object.entries(step);
    expect(entries).toHaveLength(1);
    const [kind, arg] = entries[0];
    visit(kind, arg);
    const nested = (arg as { commands?: Step[] } | null)?.commands;
    if (Array.isArray(nested)) walk(nested, visit);
  }
}

// The steps these flows use. Anything else is most likely a typo Maestro would reject on the runner.
const KNOWN = new Set([
  'launchApp', 'stopApp', 'tapOn', 'longPressOn', 'inputText', 'eraseText', 'assertVisible', 'assertNotVisible',
  'extendedWaitUntil', 'scrollUntilVisible', 'swipe', 'back', 'hideKeyboard', 'pressKey', 'takeScreenshot',
  'runFlow', 'repeat', 'waitForAnimationToEnd', 'openLink',
]);
const SELECTOR_KEYS = new Set(['text', 'id', 'index', 'above', 'below', 'leftOf', 'rightOf', 'point', 'enabled', 'checked', 'selected', 'retryTapIfNoChange', 'waitToSettleTimeoutMs', 'optional']);

/** Each text selector in a flow, with where it came from. */
function selectors(flow: Flow): string[] {
  const out: string[] = [];
  const take = (s: unknown) => {
    if (typeof s === 'string') out.push(s);
    else if (s && typeof s === 'object') {
      const o = s as Record<string, unknown>;
      for (const k of ['text', 'above', 'below', 'leftOf', 'rightOf']) if (typeof o[k] === 'string') out.push(o[k] as string);
    }
  };
  const condition = (c: unknown) => {
    const o = (c ?? {}) as Record<string, unknown>;
    take(o.visible);
    take(o.notVisible);
  };
  walk(flow.steps, (kind, arg) => {
    if (kind === 'tapOn' || kind === 'longPressOn' || kind === 'assertVisible' || kind === 'assertNotVisible') take(arg);
    if (kind === 'extendedWaitUntil') condition(arg);
    if (kind === 'scrollUntilVisible') take((arg as { element: unknown }).element);
    if (kind === 'runFlow' && arg && typeof arg === 'object') condition((arg as { when?: unknown }).when);
    if (kind === 'repeat') condition((arg as { while?: unknown }).while);
    // The label a flow hands to tap-field.yaml is a selector too.
    if (kind === 'runFlow' && arg && typeof arg === 'object') take((arg as { env?: { LABEL?: string } }).env?.LABEL);
  });
  return out;
}

// --- Words the app can show -------------------------------------------------------------------

/** Lower case, single spaces, no punctuation or spaces at either end. */
const norm = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').replace(/^[\s,.;:!?'"()\-]+|[\s,.;:!?'"()\-]+$/g, '');

/** A template's fixed part; `start` and `end` say whether a value is filled in right before or after it. */
type Fragment = { text: string; start: boolean; end: boolean; copy?: boolean };
type Corpus = { whole: Set<string>; fragments: Fragment[]; plain: string[]; data: string[] };

/**
 * The strings in the app's source: quoted strings, JSX text, and template literals. A template's
 * fixed parts are kept as fragments, since a value is filled in where they end.
 */
function sourceStrings(): { plain: string[]; fragments: Fragment[] } {
  const plain: string[] = [];
  const fragments: Fragment[] = [];
  const visit = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) visit(p);
      else if (/\.(ts|tsx)$/.test(e.name)) {
        // Comments are English too, but the app never shows them.
        const src = read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}(),])\/\/.*$/gm, '$1');
        for (const m of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) plain.push(m[1] ?? m[2]);
        for (const m of src.matchAll(/>([^<>{}]+)</g)) plain.push(m[1]);
        // plural(n, 'filter') shows "3 filters": the word is copy, in both forms.
        const cap = (w: string) => w.replace(/^./, (x) => x.toUpperCase());
        for (const m of src.matchAll(/plural\([^,()]+,\s*'([^']+)'/g)) plain.push(cap(m[1]), cap(`${m[1]}s`));
        for (const parts of templates(src)) {
          if (parts.length === 1) plain.push(parts[0]);
          else parts.forEach((text, i) => fragments.push({ text, start: i > 0, end: i < parts.length - 1 }));
        }
      }
    }
  };
  for (const d of ['app', 'screens', 'components', 'lib']) visit(path.join(root, d));
  return { plain, fragments };
}

/**
 * Every template literal in the source, as its fixed parts, including templates nested inside
 * another's `${...}` (", you rated it ${n} stars" inside a row's label).
 */
function templates(src: string): string[][] {
  const out: string[][] = [];
  // Each open template: its parts so far, and how deep in braces its current ${...} is.
  const stack: { parts: string[]; depth: number }[] = [];
  let inCode = true;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const top = stack[stack.length - 1];
    if (!inCode && top) {
      if (ch === '\\') top.parts[top.parts.length - 1] += src[++i] ?? '';
      else if (ch === '`') {
        // Back to code: the top level, or the ${...} the template sat in.
        out.push(stack.pop()!.parts);
        inCode = true;
      } else if (ch === '$' && src[i + 1] === '{') {
        i++;
        top.depth = 1;
        inCode = true;
      } else top.parts[top.parts.length - 1] += ch;
      continue;
    }
    // In code: either the top level, or inside some template's ${...}.
    if (ch === '`') {
      stack.push({ parts: [''], depth: 0 });
      inCode = false;
    } else if (ch === "'" || ch === '"') {
      // Skip a plain string, so a backtick or brace inside it is not read as code.
      for (i++; i < src.length && src[i] !== ch && src[i] !== '\n'; i++) if (src[i] === '\\') i++;
    } else if (top && ch === '{') top.depth++;
    else if (top && ch === '}' && --top.depth === 0) {
      top.parts.push('');
      inCode = false;
    }
  }
  return out;
}

// The system file pickers, which are not part of the app: Android's, then the iPhone's.
const SYSTEM = ['Select', '1 selected', 'No items', 'Show roots', 'Downloads', 'Recent', 'Browse', 'On My iPhone'];

/** Book titles, authors and note text from the seed and fixtures, the fixture file names, and what the flows type: data, not copy. */
function dataValues(): string[] {
  const out: string[] = [];
  for (const flow of flows.values()) walk(flow.steps, (kind, arg) => kind === 'inputText' && out.push(String(arg)));
  const fixtures = fs.readdirSync(path.join(dir, 'fixtures'));
  out.push(...fixtures, 'maestro-');
  const files = [path.join(root, 'seed', 'library.json'), ...fixtures.map((f) => path.join(dir, 'fixtures', f))];
  for (const f of files) {
    const data = JSON.parse(read(f)) as { books?: { title: string; author: string }[]; notes?: { text: string }[] };
    for (const b of data.books ?? []) out.push(b.title, b.author);
    for (const n of data.notes ?? []) out.push(n.text);
  }
  return [...new Set(out.filter(Boolean))].sort((x, y) => y.length - x.length);
}

function corpus(): Corpus {
  const { plain, fragments } = sourceStrings();
  const all = [...plain, ...SYSTEM].map(norm).filter(Boolean);
  // Copy is capitalised or more than one word; 'log', 'note' and ' the ' are code or glue.
  const isCopy = (t: string) => /[A-Z]|\p{L}\s+\p{L}/u.test(t);
  // A template's last words that end a sentence ("${plural(n, 'lap')} recorded.") are copy too.
  const frags = fragments
    .map((f) => ({ ...f, copy: isCopy(f.text) || (!f.end && /\p{L}[.!?]$/u.test(f.text.trim())), text: norm(f.text) }))
    .filter((f) => f.text);
  const copy = [...plain, ...SYSTEM].filter(isCopy).map(norm).filter(Boolean);
  return { whole: new Set([...copy, ...frags.filter((f) => f.copy).map((f) => f.text)]), fragments: frags, plain: [...all, ...frags.map((f) => f.text)], data: dataValues() };
}

/** A literal run of a selector, and whether it starts or ends the text (Maestro matches the whole text). */
type Run = { text: string; first: boolean; last: boolean };

/** The literal runs of a Maestro text regex: the words it needs, without the wildcards between them. */
function literals(regex: string): Run[] {
  const runs: Run[] = [];
  let run = '';
  let first = true;
  const s = regex.replace(/^\(\?i\)/, '');
  const end = (last: boolean) => {
    if (run.trim()) runs.push({ text: run, first, last });
    run = '';
    first = false;
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') {
      const next = s[++i];
      if (/[dDsSwWbB]/.test(next)) end(false);
      else run += next;
    } else if ('.*+?|()[]{}^$'.includes(ch)) end(false);
    else run += ch;
  }
  end(true);
  return runs;
}

/** Alternatives at the top level ("Recent|Downloads"): any one of them showing is enough. */
const alternatives = (regex: string) => (/^[^()[\]]*\|/.test(regex) ? regex.split('|') : [regex]);

/**
 * The phrase in this literal run that the app cannot show, or null if it can. Book titles, typed
 * text and numbers are gaps (they are filled in at run time). Each phrase between gaps has to be
 * inside one string of the app, or be whole strings and the fixed ends of templates side by side,
 * as "Sorted by Title, A to Z" is the template "Sort and filter. Sorted by ${...}" with the strings
 * "Title" and "A to Z" in it.
 */
function missingPhrase(run: Run, c: Corpus): string | null {
  let text = run.text.toLowerCase();
  for (const v of c.data) text = text.split(v.toLowerCase()).join('\u0001');
  text = text.replace(/\d+/g, '\u0001');
  const pieces = text.split('\u0001');
  for (const [at, piece] of pieces.entries()) {
    const phrase = norm(piece);
    if (!/\p{L}/u.test(phrase)) continue;
    // Where the selector has no wildcard or value before (after) this phrase, the text on screen
    // starts (ends) with it.
    const atStart = run.first && at === 0;
    const atEnd = run.last && at === pieces.length - 1;
    const inside = (s: string) => {
      for (let k = s.indexOf(phrase); k >= 0; k = s.indexOf(phrase, k + 1)) {
        const before = k === 0 || !/\p{L}/u.test(s[k - 1]);
        const after = k + phrase.length === s.length || !/\p{L}/u.test(s[k + phrase.length]);
        if (before && after && (!atStart || k === 0) && (!atEnd || k + phrase.length === s.length)) return true;
      }
      return false;
    };
    if (c.plain.some(inside)) continue;
    // Words with no letters (an arrow, a dash) are free.
    const words = phrase.split(' ').filter((w) => /\p{L}/u.test(w));
    const n = words.length;
    // Word-aligned ends: "catalog" does not end in the word "log".
    const endsWith = (t: string, p: string) => t === p || t.endsWith(` ${p}`);
    const startsWith = (t: string, p: string) => t === p || t.startsWith(`${p} `);
    /**
     * The ways words i to j can be one piece: [a value can come before it, a value can come after
     * it]. A piece is a whole string or template part, or the end of a template part right after its
     * value (only first in the phrase, where the screen text may go on before it), or the start of
     * one right before its value (only last, where it may go on after).
     */
    const ways = (i: number, j: number): [boolean, boolean][] => {
      const p = norm(words.slice(i, j).join(' '));
      const out: [boolean, boolean][] = [];
      // A whole string as one piece among several: a value like "Title" or "A to Z", not a short
      // word like "The" that could be glued anywhere.
      if (c.whole.has(p) && (j - i === n || /\s/.test(p) || p.length >= 4)) out.push([false, false]);
      for (const f of c.fragments) {
        // A short lowercase part (" on", " the ") only counts as the very end of its template, after
        // a value ("3 filters on"), never as glue in the middle of a phrase or as its start.
        if (!f.copy && !(f.text === p && j === n && i > 0 && f.start && !f.end)) continue;
        // A template's first part starts the text and its last part ends it.
        if (f.text === p && (f.start || i === 0) && (f.end || j === n)) out.push([f.start, f.end]);
        else if (f.end && endsWith(f.text, p) && i === 0 && !atStart) out.push([true, true]);
        else if (f.start && startsWith(f.text, p) && j === n && !atEnd) out.push([true, true]);
      }
      return out;
    };
    // Two pieces only sit side by side where a template fills in a value between them, or where
    // punctuation glues them (`${a}, ${b}`). "Log" and "the session" are both in the app, but
    // nothing puts them together. reach[j]: for each way to cover the first j words, whether a
    // value can come after its last piece.
    const reach: Set<boolean>[] = [new Set([true]), ...words.map(() => new Set<boolean>())];
    for (let j = 1; j <= n; j++) {
      for (let i = 0; i < j; i++) {
        if (!reach[i].size) continue;
        const glued = i > 0 && /[,.;:]$/.test(words[i - 1]);
        for (const [before, after] of ways(i, j)) if (i === 0 || glued || before || reach[i].has(true)) reach[j].add(after);
      }
    }
    if (!reach[n].size) return phrase;
  }
  return null;
}

// --- The checks --------------------------------------------------------------------------------

describe('Maestro flows', () => {
  const app = JSON.parse(read(path.join(root, 'app.json'))).expo;

  test('every flow drives the app both builds install (one id on Android and iPhone)', () => {
    expect(app.ios.bundleIdentifier).toBe(app.android.package);
    for (const flow of flows.values()) expect([flow.name, flow.appId]).toEqual([flow.name, app.android.package]);
  });

  test('config.yaml lists flows that exist, each once, and keeps going past a failure', () => {
    expect(config.flows.length).toBeGreaterThan(0);
    expect(new Set(config.flows).size).toBe(config.flows.length);
    for (const f of config.flows) expect(files).toContain(f);
    expect(config.executionOrder?.continueOnFailure).toBe(true);
  });

  test('run.sh, run-ios.sh and the report read the flow list the same way config.yaml is written', () => {
    // All three read "  - name.yaml" lines rather than parsing YAML (the report runs with no node_modules).
    const lines = [...read(path.join(dir, 'config.yaml')).matchAll(/^ {2}- (.+\.yaml)$/gm)].map((m) => m[1]);
    expect(lines).toEqual(config.flows);
  });

  test('every step is one Maestro has, with selector keys it understands', () => {
    for (const flow of flows.values()) {
      walk(flow.steps, (kind, arg) => {
        expect([flow.name, kind, KNOWN.has(kind)]).toEqual([flow.name, kind, true]);
        if ((kind === 'tapOn' || kind === 'longPressOn' || kind === 'assertVisible') && arg && typeof arg === 'object') {
          for (const k of Object.keys(arg)) expect([flow.name, k, SELECTOR_KEYS.has(k)]).toEqual([flow.name, k, true]);
        }
      });
    }
  });

  test('every text selector is a valid regular expression', () => {
    for (const flow of flows.values()) {
      for (const s of selectors(flow)) {
        if (s.includes('${')) continue;
        expect(() => new RegExp(s.replace(/^\(\?i\)/, ''), 'i')).not.toThrow();
      }
    }
  });

  test('steps an iPhone does not have only run on Android', () => {
    // Maestro skips `back` on an iPhone without a word, so a flow would carry on from the wrong screen;
    // its hideKeyboard is a small swipe that need not work.
    const instead: Record<string, string> = { back: 'go-back.yaml', hideKeyboard: 'hide-keyboard.yaml' };
    const wrong: string[] = [];
    const check = (name: string, steps: Step[], android: boolean) => {
      for (const step of steps) {
        const [kind, arg] = typeof step === 'string' ? [step, null] : Object.entries(step)[0];
        if (instead[kind] && !android) wrong.push(`${name}: ${kind} does nothing on an iPhone, use "runFlow: ${instead[kind]}"`);
        const block = arg as { commands?: Step[]; when?: { platform?: string } } | null;
        if (Array.isArray(block?.commands)) check(name, block.commands, android || block.when?.platform === 'Android');
      }
    };
    for (const flow of flows.values()) check(flow.name, flow.steps, false);
    expect(wrong).toEqual([]);
  });

  test('every shared step a flow runs exists, and gets the variables it uses', () => {
    for (const flow of flows.values()) {
      walk(flow.steps, (kind, arg) => {
        if (kind !== 'runFlow') return;
        const file = typeof arg === 'string' ? arg : (arg as { file?: string }).file;
        if (!file) return; // an inline runFlow with `when` and `commands`
        expect([flow.name, file, flows.has(file)]).toEqual([flow.name, file, true]);
        const env = typeof arg === 'object' ? Object.keys((arg as { env?: object }).env ?? {}) : [];
        const used = [...new Set([...flows.get(file)!.text.matchAll(/\$\{(\w+)[^}]*\}/g)].map((m) => m[1]))].filter((v) => !v.startsWith('MAESTRO_'));
        for (const v of used) expect([flow.name, file, v, env.includes(v)]).toEqual([flow.name, file, v, true]);
      });
    }
  });

  test('every file is either a listed flow or a shared step some flow runs', () => {
    const run = new Set<string>();
    for (const flow of flows.values()) walk(flow.steps, (kind, arg) => kind === 'runFlow' && run.add(typeof arg === 'string' ? arg : ((arg as { file?: string }).file ?? '')));
    for (const f of files) expect([f, config.flows.includes(f) || run.has(f)]).toEqual([f, true]);
  });

  test('every listed flow starts from a fresh install, so the order they run in does not matter', () => {
    const fresh = (f: Flow): boolean => {
      const first = f.steps[0];
      if (typeof first !== 'object') return false;
      const launch = (first as { launchApp?: { clearState?: boolean } }).launchApp;
      if (launch) return launch.clearState === true;
      const sub = (first as { runFlow?: unknown }).runFlow;
      return typeof sub === 'string' && flows.has(sub) && fresh(flows.get(sub)!);
    };
    for (const f of config.flows) expect([f, fresh(flows.get(f)!)]).toEqual([f, true]);
  });

  test('every flow starts with a comment saying what it checks (the report shows it)', () => {
    for (const f of config.flows) expect([f, flows.get(f)!.text.startsWith('# ')]).toEqual([f, true]);
  });

  test('screenshot names are unique within a flow', () => {
    for (const flow of flows.values()) {
      const names: string[] = [];
      walk(flow.steps, (kind, arg) => kind === 'takeScreenshot' && names.push(String(arg)));
      expect([flow.name, new Set(names).size]).toEqual([flow.name, names.length]);
    }
  });

  test('every file a flow picks is in fixtures/ (run.sh and run-ios.sh put them all on the device)', () => {
    const fixtures = fs.readdirSync(path.join(dir, 'fixtures'));
    for (const flow of flows.values()) {
      walk(flow.steps, (kind, arg) => {
        const file = kind === 'runFlow' && typeof arg === 'object' ? (arg as { env?: { FILE?: string } }).env?.FILE : undefined;
        // import-file.yaml hands its own ${FILE} on to pick-file.yaml.
        if (file && file !== '${FILE}') expect(fixtures).toContain(file);
      });
    }
    for (const script of ['run.sh', 'run-ios.sh']) expect(read(path.join(dir, script))).toContain('fixtures/*.json');
  });

  test('every text a flow looks for is still in the app, the seed, the fixtures or what the flow typed', () => {
    const c = corpus();
    const missing: string[] = [];
    let checked = 0;
    for (const flow of flows.values()) {
      for (const s of selectors(flow)) {
        if (s.includes('${')) continue;
        const found = alternatives(s).map((alt) => literals(alt).map((run) => missingPhrase(run, c)).find(Boolean) ?? null);
        checked++;
        if (!found.includes(null)) missing.push(`${flow.name}: "${s}" (the app never shows "${found[0]}")`);
      }
    }
    expect(checked).toBeGreaterThan(150);
    expect(missing).toEqual([]);
  });
});

describe('the selector check itself', () => {
  test('literals splits a regex at its wildcards, unescapes the rest, and marks the ends', () => {
    expect(literals('Lap\\. Tap when you reach page 296')).toEqual([{ text: 'Lap. Tap when you reach page 296', first: true, last: true }]);
    expect(literals('Red Rising by .*Open book')).toEqual([{ text: 'Red Rising by ', first: true, last: false }, { text: 'Open book', first: false, last: true }]);
    expect(literals('(?i)discard session')).toEqual([{ text: 'discard session', first: true, last: true }]);
    expect(literals('.*Page 296 of 380.*').map((r) => [r.first, r.last])).toEqual([[false, false]]);
    expect(alternatives('Recent|Downloads')).toEqual(['Recent', 'Downloads']);
  });

  test('missingPhrase allows data and numbers in templates, and catches reworded copy', () => {
    const c: Corpus = {
      whole: new Set(['title', 'a to z', 'log session', 'sort and filter. sorted by', 'or discard the session']),
      fragments: [
        { text: 'sort and filter. sorted by', start: false, end: true, copy: true },
        { text: 'or discard the session', start: true, end: false, copy: true },
      ],
      plain: ['title', 'a to z', 'log session', 'sort and filter. sorted by', 'pages', 'or discard the session', 'readers rate it'],
      data: ['Red Rising'],
    };
    const all = (text: string) => missingPhrase({ text, first: true, last: true }, c);
    expect(missingPhrase({ text: 'Red Rising, pages 286 to 296', first: false, last: false }, c)).toBeNull();
    expect(all('Sort and filter. Sorted by Title, A to Z')).toBeNull();
    expect(all('Log session')).toBeNull();
    expect(all('Log the session')).toBe('log the session');
    expect(all('Sorted by Name')).toBe('sorted by name');
    // A template's last words end the string: nothing can follow them.
    expect(all('Discard the session now')).toBe('discard the session now');
    // Maestro matches the whole text: "Rate it" is not the whole of "Readers rate it", but it is in it.
    expect(all('Rate it')).toBe('rate it');
    expect(missingPhrase({ text: 'rate it', first: false, last: true }, c)).toBeNull();
  });
});

describe('the end-to-end workflow', () => {
  const e2e = yaml.load(read(path.join(root, '.github', 'workflows', 'e2e.yml'))) as { on: Record<string, any>; jobs: Record<string, any> };

  test('runs the whole suite when a release branch is merged into main (a push to main)', () => {
    expect(e2e.on.push.branches).toEqual(['main']);
  });

  // A release branch's code runs end to end on its way into main, so PRs into it get Checks only.
  test('runs for PRs into main and no other branch', () => {
    expect(e2e.on.pull_request.branches).toEqual(['main']);
    const checks = yaml.load(read(path.join(root, '.github', 'workflows', 'checks.yml'))) as typeof e2e;
    expect(checks.on).toHaveProperty('pull_request', null);
  });

  test('skips the emulator for pushes and PRs that only change docs', () => {
    for (const trigger of [e2e.on.push, e2e.on.pull_request]) expect(trigger['paths-ignore']).toEqual(expect.arrayContaining(['**.md', 'docs/**', 'appstore/**']));
  });

  // The iPhone run is a workflow of its own, so what the two share is written twice.
  const ios = yaml.load(read(path.join(root, '.github', 'workflows', 'e2e-ios.yml'))) as typeof e2e;
  const step = (job: any, name: string) => job.steps.find((s: { name?: string }) => s.name === name);

  test('the iPhone workflow runs at the same times, with the same Maestro', () => {
    expect(ios.on).toEqual(e2e.on);
    const [android, iphone] = [e2e.jobs.maestro, ios.jobs['maestro-ios']];
    expect(iphone['runs-on']).toMatch(/^macos-/);
    expect([android.if, iphone.if]).toEqual([undefined, undefined]);
    expect(iphone.env.MAESTRO_VERSION).toBe(android.env.MAESTRO_VERSION);
  });

  test('it says why it ran the same way', () => {
    const name = 'Write the report';
    expect(step(ios.jobs['maestro-ios'], name)).toEqual(step(e2e.jobs.maestro, name));
  });

  test('the two never cancel each other, and a missing Mac cannot fail the Android run', () => {
    const group = (w: unknown) => (w as { concurrency: { group: string } }).concurrency.group;
    expect(group(ios)).not.toBe(group(e2e));
    expect(Object.values(e2e.jobs).map((j) => j['runs-on'])).toEqual(['ubuntu-latest']);
  });

  test('keeps the nightly run and the manual button', () => {
    expect(e2e.on.schedule?.length).toBeGreaterThan(0);
    expect(e2e.on).toHaveProperty('workflow_dispatch');
  });
});
