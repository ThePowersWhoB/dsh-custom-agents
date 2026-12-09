// Red/green test: template-adoption contract format (agency-agents precedent).
// RED against the pre-refactor lib (single 'args' wire param, schema-only codec,
// one-row patch). GREEN only after the TS+tsdown rebuild with:
//   1) descriptor ids in `<pkg>#<ns>/<method>` form,
//   2) strict codecs carrying BOTH schema.parse and create() (alpha.1/alpha.2 compat),
//   3) two-row cordis.patch.yml (plugin + top-level remote route),
//   4) package.json exports ./remote -> lib/remote.js,
//   5) lib/remote.js default-exports the TypertRemoteService subclass.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

// 1) patch: two rows
const patch = readFileSync(path.join(pkgRoot, 'cordis.patch.yml'), 'utf8');
ok('patch row 1: remote route (id dsh-custom-agents-remote, name dsh-custom-agents/remote)',
  /id:\s*dsh-custom-agents-remote\s*\n\s*name:\s*dsh-custom-agents\/remote\s*\n/.test(patch));
ok('patch row 2: plugin (id+name dsh-custom-agents)', /id:\s*dsh-custom-agents\s*\n\s*name:\s*dsh-custom-agents\s*$/.test(patch));

// 2) package.json exports ./remote
const pkg = JSON.parse(readFileSync(path.join(pkgRoot, 'package.json'), 'utf8'));
ok('exports "./remote" -> ./lib/remote.js', pkg.exports?.['./remote']?.default === './lib/remote.js' || pkg.exports?.['./remote'] === './lib/remote.js');

// 3) built client bundle: #id form + dual codec (create + schema)
const client = readFileSync(path.join(pkgRoot, 'lib', 'client.js'), 'utf8');
ok('client descriptors use #agentRoster/ id form', client.includes('dsh-custom-agents#agentRoster/'));
ok('client codecs carry create() (alpha.2 hosts)', client.includes('create:'));
ok('client codecs carry schema.parse (alpha.1 hosts)', client.includes('schema:'));

// 4) built remote module: TypertRemoteService subclass + remote-methods marker
const remote = readFileSync(path.join(pkgRoot, 'lib', 'remote.js'), 'utf8');
ok('remote.js extends TypertRemoteService', remote.includes('TypertRemoteService'));
ok('remote.js has NO hard static service declaration (boot-hang safety)', !/static inject/.test(remote));
ok('remote.js keeps versioned prototype descriptor marker', remote.includes('@deepseek-ai/dsh-typert-protocol/remote-methods'));

console.log(fail === 0 ? 'CONTRACT GREEN — template format adopted' : fail + ' CONTRACT FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);