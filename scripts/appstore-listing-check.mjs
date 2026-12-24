// Checks the draft listing copy in appstore/package/LISTING-DRAFT.md against Apple's limits.
//   node scripts/appstore-listing-check.mjs
// Reads the first fenced block under each "## <Field> (limit N)" heading.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const file = join(import.meta.dirname, '..', 'appstore', 'package', 'LISTING-DRAFT.md');
const text = readFileSync(file, 'utf8');
let failed = false;
for (const part of text.split(/^## /m).slice(1)) {
  const head = part.split('\n')[0];
  const limit = Number(/\(limit (\d+)/.exec(head)?.[1]);
  const block = /```\n([\s\S]*?)\n```/.exec(part)?.[1];
  if (!limit || block == null) continue;
  const bytes = /keywords/i.test(head);
  const n = bytes ? Buffer.byteLength(block) : [...block].length;
  const ok = n <= limit && !block.includes('—');
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${head.padEnd(32)} ${n}/${limit}${bytes ? ' bytes' : ''}`);
}
process.exit(failed ? 1 : 0);
