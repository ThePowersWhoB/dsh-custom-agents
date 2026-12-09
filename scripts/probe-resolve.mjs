// Probe: replicate cordis-plugin-loader's internal ESM resolution exactly.
import { createRequire } from 'node:module';

const loaderRequire = createRequire('file:///C:/Users/nomvu/AppData/Roaming/npm/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/cordis-plugin-loader/lib/index.js');
let addon;
try { addon = loaderRequire('node-addon-require-builtin'); console.log('addon loaded'); }
catch (error) { console.error('addon NOT available:', error.message); process.exit(1); }
const raw = addon.requireBuiltin('internal/modules/esm/loader')?.getOrInitializeCascadedLoader();
if (!raw) { console.error('no internal loader'); process.exit(1); }
const version = typeof raw.getOrCreateModuleJob === 'function' ? 'v2' : typeof raw.getModuleJobForImport === 'function' ? 'v1' : 'unknown';
console.log('internal loader version:', version);
const baseUrls = ['file:///C:/Users/nomvu/.dsh/profiles/web/', 'file:///C:/Users/nomvu/.dsh/profiles/web/package.json'];
for (const baseUrl of baseUrls) {
  for (const spec of ['dsh-custom-agents', 'dsh-skill-picker', 'dsh-github-picker']) {
    const anchor = baseUrl.endsWith('package.json') ? 'pkg-anchor' : 'dir-anchor';
    try {
      const res = raw.resolveSync(baseUrl, { specifier: spec, attributes: {} });
      console.log(`OK   resolve(${spec}) ${anchor} -> ${res && res.url ? res.url : JSON.stringify(res)}`);
    } catch (error) {
      console.log(`FAIL resolve(${spec}) ${anchor} -> ${String(error.message).split('\n')[0]}`);
    }
  }
}