// Verify the built client bundle (lib/client.js) includes the v0.6.0 TeamsPanel
// (settings.section slot). The memory hint: "lib/ (client.js currently lacks
// TeamsPanel)" — this oracle fails until a rebuild embeds it.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond) => { console.log((cond ? '  PASS  ' : '  FAIL  ') + label); if (!cond) fail++; };

const clientPath = path.join(pkgRoot, 'lib', 'client.js');
ok('lib/client.js exists', existsSync(clientPath));
if (existsSync(clientPath)) {
  const bc = readFileSync(clientPath, 'utf8');
  // TeamsPanel emits the arp-set* settings-panel classes. A stale build (pre-v0.6.0)
  // lacks them, so this is the observable "client bundles the TeamsPanel" proof.
  ok('built client bundles the TeamsPanel (arp-set classes present)', /arp-set/.test(bc));
  ok('built client reflects settings-only teams copy', /only source of the picker/.test(bc) || /only source of the picker\\u2019s/.test(bc));
}

console.log(fail === 0 ? 'CLIENT-PANEL GREEN — built client bundles the TeamsPanel' : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
