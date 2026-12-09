// Red/green test: v0.3.0 — group-broadcast mode removed (user decision) + RPC
// diagnostics surfaced. RED against the v0.2.0 sources/bundle; GREEN only after
// the groupless rewrite + tsdown rebuild.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const contract = readFileSync(path.join(pkgRoot, 'src', 'remote-contract.ts'), 'utf8');
const store = readFileSync(path.join(pkgRoot, 'src', 'roster-store.ts'), 'utf8');
const clientSrc = readFileSync(path.join(pkgRoot, 'src', 'client', 'index.ts'), 'utf8');

// 1) group mode fully gone from sources
ok('contract: RPC_METHODS has no setMode/toggle', !contract.includes("'setMode'") && !contract.includes("'toggle'"));
ok('store: no setMode method', !store.includes('setMode'));
ok('store: no toggle method', !/\btoggle\b/.test(store));
ok('store: no summonGroup', !store.includes('summonGroup'));
ok('store: no expert "all" broadcast', !store.includes("'all'"));
ok('store: no mode field in RosterState', !/mode:/.test(store));
ok('store: no enabled map', !/enabled/.test(store));
ok('client: no mode toggle buttons', !clientSrc.includes('setMode') && !clientSrc.includes('Orchestrator'));
ok('client: no enable checkboxes', !clientSrc.includes('checkbox'));

// 2) error surfacing — RPC/mount failures must reach the popup, not vanish
ok('client: error banner CSS class present', clientSrc.includes('arp-error'));
ok('client: captures call errors into state', clientSrc.includes('setError'));

// 3) eager typert registration probe (gateway registry path) — no hard static inject
const remoteSrc = readFileSync(path.join(pkgRoot, 'src', 'remote.ts'), 'utf8');
const probeSource = "get('typert'";
ok('remote: eager typert registration probe', remoteSrc.includes(probeSource));
ok('remote: no static inject (boot-hang safety)', !/static inject/.test(remoteSrc));

// 4) built artifacts agree (rebuilt lib)
const libClient = path.join(pkgRoot, 'lib', 'client.js');
const libRemote = path.join(pkgRoot, 'lib', 'remote.js');
ok('lib/client.js exists', existsSync(libClient));
ok('lib/remote.js exists', existsSync(libRemote));
if (existsSync(libClient) && existsSync(libRemote)) {
  const bc = readFileSync(libClient, 'utf8');
  const br = readFileSync(libRemote, 'utf8');
  const probeBuilt = 'get(' + '"typert';
  ok('built client: no setMode', !bc.includes('setMode'));
  ok('built client: error banner present', bc.includes('arp-error'));
  ok('built remote: no setMode/toggle methods', !br.includes('setMode') && !br.includes('toggle'));
  ok('built remote: eager typert probe present', br.includes(probeBuilt) || br.includes(probeBuiltAlt));
  ok('built remote: no static inject', !/static inject/.test(br));
  ok('built contract: descriptors still #id form', bc.includes('dsh-custom-agents#agentRoster/'));
}

console.log(fail === 0 ? 'V0.3.0 GREEN — groupless + diagnostics' : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
