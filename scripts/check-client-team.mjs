// Verify the built client bundle (lib/client.js) embeds the v0.7.0 team features:
// per-team expand/collapse (picker + settings panel) and Export/Import buttons.
// Fails until a rebuild embeds them (mirrors the v0.6.0 TeamsPanel dead-code detection).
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
  ok('built client has export/import buttons (Export/Import)', /Export/.test(bc) && /Import/.test(bc));
  ok('built client has picker collapse toggle (arp-div-arrow)', /arp-div-arrow/.test(bc));
  ok('built client has settings collapse (arp-set-collapse)', /arp-set-collapse/.test(bc));
  ok('built client has Save button hover (arp-set-btn-primary:hover)', /arp-set-btn-primary:hover/.test(bc) || /arp-set-btn-primary\\s\*:hover/.test(bc));
}

console.log(fail === 0 ? 'CLIENT-TEAM GREEN — built client bundles team collapse + export/import' : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
