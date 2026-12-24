// Typecheck and Jest results as a report:
//   checks-report/summary.md   for the GitHub Actions job summary
//   checks-report/index.html   the results page, uploaded as an artifact
// Reads typecheck.txt (tsc output), jest-results.json (jest --json) and the step outcomes
// passed in as TYPECHECK_OUTCOME and JEST_OUTCOME.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..', '..');
const out = join(root, 'checks-report');
mkdirSync(out, { recursive: true });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const md = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const secs = (ms) => `${(ms / 1000).toFixed(1)}s`;
// Strip terminal colours from Jest's failure messages.
// eslint-disable-next-line no-control-regex
const plain = (s) => String(s).replace(/\u001b\[[0-9;]*m/g, '');

const tscOutcome = process.env.TYPECHECK_OUTCOME ?? 'unknown';
const jestOutcome = process.env.JEST_OUTCOME ?? 'unknown';
const tsc = existsSync(join(root, 'typecheck.txt')) ? readFileSync(join(root, 'typecheck.txt'), 'utf8') : '';
const tscErrors = tsc.split('\n').filter((l) => /error TS\d+/.test(l));
const jest = existsSync(join(root, 'jest-results.json')) ? JSON.parse(readFileSync(join(root, 'jest-results.json'), 'utf8')) : null;

const files = (jest?.testResults ?? []).map((r) => ({
  file: relative(root, r.name),
  passed: r.assertionResults.filter((a) => a.status === 'passed').length,
  failed: r.assertionResults.filter((a) => a.status === 'failed').length,
  skipped: r.assertionResults.filter((a) => a.status === 'pending' || a.status === 'skipped' || a.status === 'todo').length,
  ms: (r.endTime ?? 0) - (r.startTime ?? 0),
  failures: r.assertionResults.filter((a) => a.status === 'failed').map((a) => ({ name: a.fullName, message: plain(a.failureMessages.join('\n')) })),
  suiteError: r.status === 'failed' && r.assertionResults.every((a) => a.status !== 'failed') ? plain(r.message) : '',
})).sort((a, b) => b.failed - a.failed || a.file.localeCompare(b.file));

const ok = (o) => (o === 'success' ? '✅' : o === 'skipped' ? '⚪' : '❌');
const tests = jest ? `${jest.numPassedTests} passed, ${jest.numFailedTests} failed${jest.numPendingTests ? `, ${jest.numPendingTests} skipped` : ''} in ${jest.numTotalTestSuites} files` : 'did not run';
const time = jest ? secs(Math.max(...files.map((f) => f.ms), 0)) : '';

let m = `## Checks: ${tscOutcome === 'success' && jestOutcome === 'success' ? '✅ passed' : '❌ failed'}\n\n`;
m += '| | Check | Result |\n|---|---|---|\n';
m += `| ${ok(tscOutcome)} | Typecheck (\`tsc --noEmit\`) | ${tscOutcome === 'success' ? 'no errors' : tscOutcome === 'skipped' ? 'did not run' : `${tscErrors.length} error${tscErrors.length === 1 ? '' : 's'}`} |\n`;
m += `| ${ok(jestOutcome)} | Jest | ${tests} |\n`;
if (tscErrors.length) {
  m += `\n<details open><summary>Typecheck errors</summary>\n\n\`\`\`\n${tscErrors.slice(0, 50).join('\n')}\n\`\`\`\n</details>\n`;
}
const failing = files.filter((f) => f.failed || f.suiteError);
for (const f of failing) {
  m += `\n<details open><summary>❌ <b>${esc(f.file)}</b></summary>\n\n`;
  if (f.suiteError) m += `\`\`\`\n${f.suiteError.slice(0, 3000)}\n\`\`\`\n`;
  for (const t of f.failures) m += `**${esc(t.name)}**\n\`\`\`\n${t.message.slice(0, 3000)}\n\`\`\`\n`;
  m += '</details>\n';
}
if (files.length) {
  m += `\n<details><summary>All ${files.length} test files</summary>\n\n| | File | Passed | Failed | Skipped | Time |\n|---|---|---|---|---|---|\n`;
  for (const f of files) m += `| ${f.failed || f.suiteError ? '❌' : '✅'} | ${md(f.file)} | ${f.passed} | ${f.failed} | ${f.skipped} | ${secs(f.ms)} |\n`;
  m += '\n</details>\n';
}
writeFileSync(join(out, 'summary.md'), m);

const css = `body{font:15px/1.45 -apple-system,system-ui,sans-serif;background:#151310;color:#F6F0E2;margin:0;padding:32px;max-width:1100px}
h1{font-size:26px}h2{font-size:20px;margin-top:28px}.pass{color:#7FC48A}.fail{color:#FF7A6B}.dim{color:#ADA392}
table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2A2621;padding:6px 8px;text-align:left}pre{background:#2A2621;padding:12px;border-radius:10px;overflow-x:auto;font-size:13px}`;
let h = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Checks</title><style>${css}</style><body>`;
h += `<h1>Checks: <span class="${tscOutcome === 'success' && jestOutcome === 'success' ? 'pass">passed' : 'fail">failed'}</span></h1>`;
h += `<p class="dim">${process.env.GITHUB_SHA ? `Commit ${esc(process.env.GITHUB_SHA.slice(0, 7))}. ` : ''}Typecheck: ${esc(tscOutcome)}. Jest: ${esc(tests)}${time ? ` (slowest file ${time})` : ''}.</p>`;
if (tscErrors.length) h += `<h2 class="fail">Typecheck errors</h2><pre>${esc(tscErrors.join('\n'))}</pre>`;
for (const f of failing) {
  h += `<h2 class="fail">${esc(f.file)}</h2>`;
  if (f.suiteError) h += `<pre>${esc(f.suiteError)}</pre>`;
  for (const t of f.failures) h += `<p><b>${esc(t.name)}</b></p><pre>${esc(t.message)}</pre>`;
}
h += '<h2>Test files</h2><table><tr><th></th><th>File</th><th>Passed</th><th>Failed</th><th>Skipped</th><th>Time</th></tr>';
for (const f of files) h += `<tr><td class="${f.failed || f.suiteError ? 'fail">✗' : 'pass">✓'}</td><td>${esc(f.file)}</td><td>${f.passed}</td><td>${f.failed}</td><td>${f.skipped}</td><td>${secs(f.ms)}</td></tr>`;
h += '</table></body></html>\n';
writeFileSync(join(out, 'index.html'), h);
console.log(`typecheck ${tscOutcome}, jest ${tests}`);
