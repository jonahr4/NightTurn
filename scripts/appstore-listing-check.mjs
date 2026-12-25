// Checks the App Store copy in appstore/LISTING.md and REVIEW-NOTES.md against Apple's limits.
//   node scripts/appstore-listing-check.mjs          add --live to also load the web addresses
// Reads the first fenced block under each "## <Field> (limit N characters|bytes)", "(web address)" or
// "(no stated limit)" heading. Also fails on em dashes, a missing field, a keyword that repeats the name or
// subtitle, and any text that CONNECT-GUIDE.md (what Jonah pastes from) does not carry word for word.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name) => readFileSync(join(import.meta.dirname, '..', 'appstore', name), 'utf8');
const guide = read('CONNECT-GUIDE.md');
const fields = new Map();
let failed = false;
const report = (problems, name, size) => {
  if (problems.length) failed = true;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name.padEnd(28)} ${size}${problems.length ? `  ${problems.join('; ')}` : ''}`);
};

for (const part of `${read('LISTING.md')}\n${read('REVIEW-NOTES.md')}`.split(/^## /m).slice(1)) {
  const head = /^(.+?) \((?:limit (\d+) (characters|bytes)|web address|no stated limit)\)$/.exec(part.split('\n')[0]);
  if (!head) continue;
  const [, name, limit, unit] = head;
  const block = /```\n([\s\S]*?)\n```/.exec(part)?.[1] ?? '';
  fields.set(name, block);
  const size = unit === 'bytes' ? Buffer.byteLength(block) : [...block].length;
  const problems = [];
  if (!block.trim()) problems.push('empty');
  if (limit && size > Number(limit)) problems.push('too long');
  if (block.includes('\u2014')) problems.push('em dash');
  if (!guide.includes(block)) problems.push('not the same in CONNECT-GUIDE.md');
  if (part.split('\n')[0].endsWith('(web address)')) {
    if (!/^https:\/\/\S+$/.test(block)) problems.push('not an https address');
    else if (process.argv.includes('--live')) {
      const status = await fetch(block).then((r) => r.status, (e) => e.message);
      if (status !== 200) problems.push(`does not load: ${status}`);
    }
  }
  report(problems, name, limit ? `${size}/${limit} ${unit}` : `${size} characters`);
}

const need = ['App name', 'Subtitle', 'Keywords', 'Promotional text', 'Description', 'Support URL', 'Marketing URL', 'Privacy policy URL', 'Copyright', "What's New", 'Notes'];
report(need.filter((n) => !fields.has(n)).map((n) => `missing ${n}`), 'every field present', `${need.length} fields`);

// Apple: don't repeat the name, subtitle or category (Books), don't add plurals, and use words over two letters.
const single = (w) => w.toLowerCase().replace(/s$/, '');
for (const [name, subtitle, keywords] of [['App name', 'Subtitle', 'Keywords'], ['Alternative app name', 'Alternative subtitle', 'Alternative keywords']]) {
  const seen = new Set(['book', ...`${fields.get(name)} ${fields.get(subtitle)}`.split(/[^a-z]+/i).filter(Boolean).map(single)]);
  const problems = [];
  const words = (fields.get(keywords) ?? '').split(',');
  for (const w of words) {
    if (w !== w.trim() || w.length < 3) problems.push(`"${w}" has a space or is too short`);
    if (seen.has(single(w))) problems.push(`"${w}" repeats`);
    seen.add(single(w));
  }
  report(problems, `${keywords}, no repeats`, `${words.length} words`);
}
for (const name of ['CONNECT-GUIDE.md', 'LISTING.md', 'KEYWORDS.md', 'REVIEW-NOTES.md']) report(read(name).includes('\u2014') ? ['em dash'] : [], name, 'no em dashes');
process.exit(failed ? 1 : 0);
