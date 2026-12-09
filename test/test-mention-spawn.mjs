// Test for DSH Expert Mode Architecture:
// 1) System prompt section registration via target.systemPrompt.section() (name: 'custom:experts', order: 117).
// 2) Parent model receives dynamic system prompt listing active .dsh/agents experts and delegation directives.
// 3) Subagents are protected by recursion guard (parentSession !== undefined in session header suppresses the section).
// 4) Empty roster produces no system prompt text.
// 5) Messages are NOT mutated by any pre-step hook (clean user text preserved).
// 6) Clean subagent execution via summon_expert and summon_experts with delegation tools denied.

import { createRosterStore } from '../src/roster-store.ts';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const storeSrc = readFileSync(path.join(pkgRoot, 'src', 'roster-store.ts'), 'utf8');

// 1) Structural verification in store source
ok('target.systemPrompt.section is registered with order: 117',
  storeSrc.includes("order: 117") && storeSrc.includes("name: 'custom:experts'"),
  'system prompt section with order 117 missing');

ok('recursion guard checks parentSession !== undefined',
  storeSrc.includes('parentSession !== undefined'),
  'parentSession recursion guard missing');

ok('delegation tools deny list is defined',
  storeSrc.includes('DELEGATION_TOOL_DENY') && storeSrc.includes("'summon_expert'"),
  'DELEGATION_TOOL_DENY missing');

// 2) Mock Cordis context
let registeredSection = null;
const registeredTools = [];
const startCalls = [];

const dummyAgents = [
  { slug: 'life-strategist', name: 'Life Strategist', emoji: '🧭', description: 'Aligns goals', usecase: 'Life planning', body: 'You are the Life Strategist.', division: 'Life' },
  { slug: 'universal-scribe', name: 'Universal Scribe', emoji: '✍️', description: 'Ingests docs', usecase: 'Scribe', body: 'You are the Universal Scribe.', division: 'Docs' },
];

const ctx = {
  fs: {
    resolve: async () => ({ target: '/w/.dsh' }),
    listDir: async () => [
      { type: 'file', name: 'life-strategist.md', target: 'life-strategist.md' },
      { type: 'file', name: 'universal-scribe.md', target: 'universal-scribe.md' },
    ],
    readText: async (t) => {
      if (String(t).includes('life-strategist')) {
        return '# Life Strategist Agent Instructions\n# CORE DIRECTIVE\nYou are the 🧭 Life Strategist. Aligns goals.\n# GUIDELINES\n- **Process Awareness**: Life planning.\n\nYou are the Life Strategist.';
      }
      return '# Universal Scribe Agent Instructions\n# CORE DIRECTIVE\nYou are the ✍️ Universal Scribe. Ingests docs.\n# GUIDELINES\n- **Process Awareness**: Scribe.\n\nYou are the Universal Scribe.';
    },
  },
  subagents: {
    list: () => ['spawn'],
    getProvider: () => undefined,
    startContinuable: async (spec) => spec,
    start: async (provider, spec) => {
      startCalls.push({ provider, spec });
      return {
        result: Promise.resolve({ stopReason: 'completed', output: [{ type: 'text', text: 'Analysis complete.' }] }),
        dispose: async () => {},
      };
    },
  },
  commands: { register: () => () => {} },
  tools: { register: (t) => registeredTools.push(t) },
  systemPrompt: {
    section: (options) => {
      registeredSection = options;
      return () => {};
    },
  },
  settings: { register: () => ({ get: () => ({ teams: [] }), watch: () => () => {}, update: async () => {} }) },
  get: (k) => (k === 'fs' ? ctx.fs : k === 'subagents' ? ctx.subagents : undefined),
  on: () => () => {},
  effect: (factory) => { factory(); return () => {}; },
  reflect: { provide: () => {} },
};

const roster = createRosterStore(ctx);
roster.state.workspaceRoot = '/w';
roster.state.agents = dummyAgents;
roster.install(ctx);

ok('systemPrompt.section was registered by install()', Boolean(registeredSection), 'section not registered');

// Test prompt content for parent session
const parentContext = { agent: { session: { header: { cwd: '/w' } } } };
const promptText = registeredSection ? registeredSection.text(parentContext) : '';
ok('system prompt contains Custom Expert Mode header',
  promptText.includes('## Custom Expert Mode (.dsh/agents)'),
  'prompt header missing');
ok('system prompt contains agent names and slugs',
  promptText.includes('Life Strategist (@life-strategist)') && promptText.includes('Universal Scribe (@universal-scribe)'),
  'agent roster missing from prompt');
ok('system prompt contains delegation directives',
  promptText.includes('call summon_expert or summon_experts immediately'),
  'delegation directives missing from prompt');

// Test recursion shield on subagent session
const subagentContext = { agent: { session: { header: { cwd: '/w', parentSession: 'parent-session-123' } } } };
const subagentPrompt = registeredSection ? registeredSection.text(subagentContext) : 'non-empty';
ok('subagent session gets empty system prompt (recursion shield)',
  subagentPrompt === '',
  'subagent received non-empty prompt: ' + subagentPrompt);

// Test empty roster behavior
const savedAgents = roster.state.agents;
roster.state.agents = [];
const emptyPrompt = registeredSection ? registeredSection.text(parentContext) : 'non-empty';
ok('empty roster returns empty system prompt',
  emptyPrompt === '',
  'empty roster returned non-empty prompt');
roster.state.agents = savedAgents;

// Test messages are NOT mutated by expandMentions
const userMsg = '@life-strategist please analyze this, and @universal-scribe write it up.';
ok('expandMentions preserves user text verbatim without mutation',
  roster.expandMentions(userMsg) === userMsg,
  'expandMentions mutated user text');

// Test tool dispatch: summon_expert dispatches clean task and persona with denied delegation tools
const summonTool = registeredTools.find((t) => t.name === 'summon_expert');
ok('summon_expert tool is registered', Boolean(summonTool), 'summon_expert not found');

if (summonTool) {
  const execContext = { agent: { session: { header: { cwd: '/w' } } }, signal: new AbortController().signal };
  const res = await summonTool.execute({ expert: 'life-strategist', task: 'review budget' }, execContext);
  ok('summon_expert returned valid answer', res && res.answer === 'Analysis complete.', 'unexpected answer: ' + JSON.stringify(res));
  ok('subagent was started with persona containing agent body and team context',
    startCalls.length > 0 && startCalls[0].spec.persona.includes('You are the Life Strategist.') && startCalls[0].spec.persona.includes('YOUR TEAM'),
    'persona missing from start call');
  ok('subagent received clean task in prompt without markers',
    startCalls.length > 0 && startCalls[0].spec.prompt[0].text === 'review budget',
    'prompt polluted');
  ok('subagent toolFilter denies delegation tools',
    Array.isArray(startCalls[0]?.spec?.toolFilter?.deny) && startCalls[0].spec.toolFilter.deny.includes('summon_expert') && startCalls[0].spec.toolFilter.deny.includes('summon_experts'),
    'toolFilter missing delegation deny');
}

// Test multi-expert parallel dispatch: summon_experts
const summonExpertsTool = registeredTools.find((t) => t.name === 'summon_experts');
ok('summon_experts tool is registered', Boolean(summonExpertsTool), 'summon_experts not found');

if (summonExpertsTool) {
  startCalls.length = 0;
  const execContext = { agent: { session: { header: { cwd: '/w' } } }, signal: new AbortController().signal };
  const res = await summonExpertsTool.execute({
    experts: [
      { expert: 'life-strategist', task: 'task 1' },
      { expert: 'universal-scribe', task: 'task 2' }
    ]
  }, execContext);
  ok('summon_experts returned 2 results', res?.results?.length === 2 && res.results.every((r) => r.ok), 'failed multi-summon: ' + JSON.stringify(res));
  ok('summon_experts dispatched 2 subagents', startCalls.length === 2, 'expected 2 starts, got ' + startCalls.length);
}

console.log(fail === 0
  ? 'EXPERT-MODE GREEN — system prompt order:117, recursion shield, and clean subagent dispatch verified'
  : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
