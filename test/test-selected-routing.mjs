// Test for v0.9.0: Anti-recursion shield, removal of handleSelectedAgent from pre-step,
// and preset conversion architecture.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRosterStore } from '../src/roster-store.ts';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const store = readFileSync(path.join(pkgRoot, 'src', 'roster-store.ts'), 'utf8');

// 1) G1: handleSelectedAgent must be REMOVED from pre-step hook to prevent the 167-subagent loop.
ok('pre-step hook does NOT call handleSelectedAgent (prevents recursive child loop)',
  !/handleSelectedAgent\s*\(/.test(store),
  'handleSelectedAgent is still present in roster-store.ts');

// 2) G2: requireParent helper must be implemented to guard against subagents summoning experts.
ok('roster-store has requireParent recursion guard',
  /function\s+requireParent\s*\(/.test(store),
  'no requireParent function in roster-store.ts');

// 3) G2: isSubagent helper checks parentSession header.
ok('isSubagent checks agent parentSession header',
  /parentSession\s*!==\s*undefined/.test(store),
  'isSubagent does not check parentSession');

// 4) G2: summon_expert execute enforces requireParent.
ok('summon_expert tool execute calls requireParent(exec)',
  /requireParent\s*\(\s*exec\s*\)/.test(store),
  'summon_expert execute does not call requireParent');

// 5) G3: DELEGATION_TOOL_DENY must deny all delegation tools for subagents.
ok('tool deny list includes all 4 delegation tools',
  store.includes("'summon_expert'") &&
  store.includes("'list_experts'") &&
  store.includes("'describe_expert'") &&
  store.includes("'get_team'"),
  'DELEGATION_TOOL_DENY is missing required tools');

// 6) G5: syncPresets RPC method exists on store interface and implementation.
ok('roster-store implements syncPresets RPC method',
  /async\s+syncPresets\s*\(/.test(store),
  'syncPresets method missing from createRosterStore');

// 7) BEHAVIORAL: requireParent throws when called from a child session.
let subagentExec = {
  agent: {
    session: {
      header: {
        parentSession: 'parent-123'
      }
    }
  }
};

let fakeTools = [];
let fakeTarget = {
  effect: (fn) => fn(),
  tools: { register: (t) => fakeTools.push(t) },
  on: () => {},
  settings: { register: () => ({ get: () => ({}), watch: () => () => {}, update: async () => {} }) },
  commands: { register: () => () => {} },
  subagents: { list: () => [], startContinuable: async () => {} },
  fs: { resolve: async () => '', listDir: async () => [], readText: async () => '' },
  get: () => {},
  reflect: { provide: () => {} },
};

const roster = createRosterStore(fakeTarget);
roster.install(fakeTarget);

const summonTool = fakeTools.find((t) => t.name === 'summon_expert');
ok('summon_expert tool is registered', Boolean(summonTool), 'summon_expert tool was not registered');

if (summonTool) {
  let callResult = await summonTool.execute({ expert: 'life-strategist', task: 'help' }, subagentExec);
  ok('summon_expert blocks subagents from delegating (requireParent shield)',
    callResult.answer.includes('subagents cannot summon other experts'),
    'summon_expert allowed a subagent to delegate: ' + JSON.stringify(callResult));
}

// 8) BEHAVIORAL: routeSelected is a safe identity passthrough in v0.9.0.
const sampleText = 'Hello agent world';
ok('routeSelected returns plain text unmodified',
  roster.routeSelected(sampleText) === sampleText,
  'routeSelected mutated text: ' + roster.routeSelected(sampleText));

if (fail > 0) {
  console.error(`\nFAILED ${fail} checks`);
  process.exit(1);
}

console.log('\nSELECTED-ROUTING & RECURSION SHIELD GREEN — v0.9.0 requirements verified');
