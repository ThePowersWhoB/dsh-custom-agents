// Red/green test: agent display names come from the `name:` YAML frontmatter field,
// NOT from the body CORE-DIRECTIVE regex (which over-captures text like
// "Accounting Manager, directing the financial health of the enterprise").
// The `name:` field is always `<emoji> <Canonical Name>` — the emoji is stripped,
// and the canonical name is what the picker/tools lay out.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const ws = 'C:/Users/nomvu/OneDrive/Desktop/ecomach/global-workspace';
const agentsDir = path.join(ws, '.dsh', 'agents');
const parsePath = path.join(pkgRoot, 'src', 'parse.mjs');

if (!existsSync(parsePath)) {
  ok('parse.mjs exists', false);
  console.log(fail + ' FAILURE(S)');
  process.exit(1);
}
const mod = await import(pathToFileURL(parsePath).href);

// 1) the known over-capture case: accounting-manager's directive includes a comma phrase
const acctText = readFileSync(path.join(agentsDir, 'accounting-manager.md'), 'utf8');
const acct = mod.parseAgentFile('accounting-manager', acctText);
ok("accounting-manager name is 'Accounting Manager'", acct.name === 'Accounting Manager', JSON.stringify(acct.name));

// 2) the emoji must NOT leak into the name (it is a separate field)
ok('accounting-manager emoji is separate & non-empty', !!acct.emoji && !acct.name.includes(acct.emoji));

// 3) for every real agent, the canonical name equals the `name:` field minus its leading emoji
const files = readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
let allMatch = true;
let sample = [];
for (const f of files) {
  const text = readFileSync(path.join(agentsDir, f), 'utf8');
  const slug = f.replace(/\.md$/, '');
  const p = mod.parseAgentFile(slug, text);
  const fm = text.match(/^name:\s*(.+)$/m);
  const field = fm ? fm[1].trim().replace(/^['"]|['"]$/g, '') : '';
  // expected = field with the leading emoji token removed (field is "<emoji> <Name>")
  const sp = field.search(/\s/);
  const expected = sp < 0 ? field : field.slice(sp + 1).trim();
  if (p.name !== expected) {
    allMatch = false;
    if (sample.length < 8) sample.push(`${slug} => parse="${p.name}" nameField="${field}"`);
  }
}
ok(`all ${files.length} agent names match their name: field`, allMatch, sample.join(' | ') || '(sample)');

// 4) the store exposes name from getState
const store = readFileSync(path.join(pkgRoot, 'src', 'roster-store.ts'), 'utf8');
ok('getState maps agent.name into payload', /name:\s*a\.name/.test(store));

console.log((fail === 0 ? 'NAME GREEN — names pulled from name: field' : fail + ' FAILURE(S)'));
process.exit(fail === 0 ? 0 : 1);
