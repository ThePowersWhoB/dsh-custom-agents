// G1 — package structure check.
import { readFileSync } from 'node:fs';
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
let fail = 0;
const ok = (label, cond) => { console.log((cond ? '  PASS  ' : '  FAIL  ') + label); if (!cond) fail++; };
ok('name is dsh-custom-agents', pkg.name === 'dsh-custom-agents');
ok('dsh.bundle.patch points at ./cordis.patch.yml', pkg.dsh?.bundle?.patch === './cordis.patch.yml');
ok('dsh.client.platform is web', pkg.dsh?.client?.platform === 'web');
ok('dsh.client.inject lists remote+renderer+input-trigger', JSON.stringify(pkg.dsh?.client?.inject) === JSON.stringify(['@deepseek-ai/dsh-api-remotes', '@deepseek-ai/dsh-client-ui-renderer', '@deepseek-ai/dsh-client-ui-input-trigger']));
ok('exports "." -> lib/index.js', pkg.exports?.['.']?.default === './lib/index.js' || pkg.exports?.['.'] === './lib/index.js');
ok('exports "./client" -> lib/client.js', pkg.exports?.['./client']?.default === './lib/client.js' || pkg.exports?.['./client'] === './lib/client.js');
ok('exports "./remote" -> lib/remote.js', pkg.exports?.['./remote']?.default === './lib/remote.js' || pkg.exports?.['./remote'] === './lib/remote.js');
ok('runtime deps pinned', !!pkg.dependencies?.['@deepseek-ai/dsh-typert-protocol'] && !!pkg.dependencies?.['@deepseek-ai/dsh-tools']);
const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8');
ok('patch row 1: remote route (dsh-custom-agents-remote -> dsh-custom-agents/remote)', /id:\s*dsh-custom-agents-remote\s*\n\s*name:\s*dsh-custom-agents\/remote\s*\n/.test(patch));
ok('patch row 2: plugin (id+name dsh-custom-agents)', /id:\s*dsh-custom-agents\s*\n\s*name:\s*dsh-custom-agents\s*$/.test(patch));
console.log(fail === 0 ? 'G1 ALL PASS' : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);