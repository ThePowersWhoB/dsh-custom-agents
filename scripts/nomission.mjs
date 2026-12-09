import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseAgentFile } from '../src/parse.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const W = join(here, '..', '..', '..', '..', '.dsh');
const missing = [];
for (const f of readdirSync(join(W, 'agents')).filter((f) => f.endsWith('.md'))) {
  const t = readFileSync(join(W, 'agents', f), 'utf8');
  if (!parseAgentFile(f.replace(/\.md$/, ''), t).description) missing.push(f);
}
console.log('count=' + missing.length);
console.log(missing.join('\n'));
const sample = missing[0];
if (sample) {
  const t = readFileSync(join(W, 'agents', sample), 'utf8');
  const line = t.split('\n').find((l) => /mission/i.test(l));
  console.log('\nSAMPLE: ' + sample);
  console.log('mission-ish line: ' + (line ?? '(none)'));
}
