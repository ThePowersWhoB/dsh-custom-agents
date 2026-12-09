// Red/green test for v0.7.6 persistence of the SELECTED agent per workspace.
// USER CONCERN: the selected-agent currently lives only in in-memory RosterState
// (createRosterStore closure), so it resets on every host restart / new session.
// We want the agent selection to PERSIST so the user can pick different agents in
// different sessions/workspaces and keep chatting with that agent until deselect.
//
// DESIGN (v0.7.6): persist `selected` PER WORKSPACE in the existing settings
// namespace `dsh-custom-agents` as `selectedByWorkspace: Record<workspaceRoot, slug>`.
// Hydrate `state.selected` from that map when the roster resolves its workspace root;
// persist on select; remove the entry on deselect; validate the slug still exists.
//
// This test drives the REAL store (createRosterStore) with a mock host ctx whose
// settings.register returns a scope that records update() and returns get().
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRosterStore } from '../src/roster-store.ts';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const AGENT_BODIES = {
  'life-strategist.md': ['---', 'name: 🧭 Life Strategist', 'description: Aligns goals', 'usecase: Life planning', '---', 'You are the 🧭 Life Strategist.'].join('\n'),
  'accounting-manager.md': ['---', 'name: 📊 Accounting Manager', 'description: Books', 'usecase: Finance', '---', 'You are the 📊 Accounting Manager.'].join('\n'),
};

// settingsValue is the mutable persistent store (shared across "sessions").
// update() merges; get() returns a copy. This mirrors the settings service.
function makeSettingsStore() {
  return { value: { teams: [], selectedByWorkspace: {} }, updates: 0 };
}
function mockCtx(settingsStore) {
  const scope = {
    get: () => ({ ...settingsStore.value }),
    watch: () => () => {},
    update: async (patch) => { settingsStore.updates++; Object.assign(settingsStore.value, patch); },
  };
  return {
    fs: {
      resolve: async () => ({}),
      listDir: async () => Object.keys(AGENT_BODIES).map((name) => ({ name, type: 'file', target: { name } })),
      readText: async (target) => AGENT_BODIES[target?.name] ?? '',
    },
    get: () => undefined,
    commands: { register: () => () => {} },
    subagents: { list: () => [], start: async () => ({ result: { stopReason: 'stop', output: [], diagnostic: null }, dispose: async () => {} }) },
    tools: { register: () => () => {} },
    settings: { register: () => scope },
    on: () => () => {},
    effect: (factory) => { const d = factory(); return typeof d === 'function' ? d : () => {}; },
    reflect: { provide: () => undefined },
  };
}
function freshStore(settingsStore) {
  const ctx = mockCtx(settingsStore);
  const store = createRosterStore(ctx);
  store.install(ctx);
  return store;
}

const rootA = 'C:/workspaces/project-a';
const rootB = 'C:/workspaces/project-b';

(async () => {
  // ---- Session 1 in workspace A: select life-strategist ----
  const settingsStore = makeSettingsStore();
  const storeA = freshStore(settingsStore);
  await storeA.refreshRoster(rootA);
  storeA.select('life-strategist');

  // 1) select() must PERSIST the selection keyed by the current workspace root.
  ok('select persists the selection per workspace in settings',
    settingsStore.value.selectedByWorkspace[rootA] === 'life-strategist',
    `expected selectedByWorkspace[${rootA}]=life-strategist, got ${JSON.stringify(settingsStore.value.selectedByWorkspace)}`);

  // 2) The in-memory selected is set for the current workspace.
  ok('in-memory state.selected is set after select',
    storeA.state.selected === 'life-strategist',
    'state.selected not life-strategist');

  // ---- Session 2 (fresh store = new session/restart) in the SAME workspace A ----
  const storeA2 = freshStore(settingsStore);
  await storeA2.refreshRoster(rootA);
  ok('selection is RESTORED in a fresh store for the same workspace',
    storeA2.state.selected === 'life-strategist',
    `fresh store state.selected=${JSON.stringify(storeA2.state.selected)}, expected life-strategist (persistence failed)`);

  // ---- Session 3 (fresh store) in a DIFFERENT workspace B ----
  const storeB = freshStore(settingsStore);
  await storeB.refreshRoster(rootB);
  storeB.select('accounting-manager');
  ok('a different workspace can hold a DIFFERENT selection (no cross-contamination)',
    storeB.state.selected === 'accounting-manager' && storeA2.state.selected === 'life-strategist',
    'workspaces bleed into each other');
  ok('both selections are stored separately in the settings map',
    settingsStore.value.selectedByWorkspace[rootA] === 'life-strategist'
      && settingsStore.value.selectedByWorkspace[rootB] === 'accounting-manager',
    `map=${JSON.stringify(settingsStore.value.selectedByWorkspace)}`);

  // ---- Deselect in workspace A clears its persisted entry ----
  storeA2.select(null);
  ok('deselect clears the persisted entry for that workspace',
    !(rootA in settingsStore.value.selectedByWorkspace),
    `expected no ${rootA} in ${JSON.stringify(settingsStore.value.selectedByWorkspace)}`);
  ok('deselect clears in-memory selected for that workspace',
    storeA2.state.selected === null,
    'state.selected not null after deselect');

  // ---- Hydration validates the slug still exists in the roster ----
  // A persisted slug that no longer matches any agent must be dropped on hydrate.
  settingsStore.value.selectedByWorkspace[rootA] = 'no-such-agent';
  const storeA3 = freshStore(settingsStore);
  await storeA3.refreshRoster(rootA);
  ok('a stale persisted slug (no matching agent) is cleared on hydrate',
    storeA3.state.selected === null,
    `stale slug survived: state.selected=${JSON.stringify(storeA3.state.selected)}`);

  console.log(fail === 0
    ? 'SELECTION-PERSISTENCE GREEN — selected agent persists per workspace across sessions; deselect clears; workspaces stay independent'
    : fail + ' FAILURE(S)');
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => { console.error('TEST CRASH:', e); process.exit(1); });
