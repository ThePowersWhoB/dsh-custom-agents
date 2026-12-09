import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const storeChunk = fs.readdirSync(path.join(pkgRoot, 'lib')).find(f => f.startsWith('roster-store-') && f.endsWith('.js'))
const storeModule = await import(pathToFileURL(path.join(pkgRoot, 'lib', storeChunk)).href)
const createRosterStore = storeModule.n || storeModule.createRosterStore

console.log('--- TEST SUITE: test-agent-presets-registry.mjs ---')

const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-preset-test-'))
process.env.DSH_HOME = tempHome

// Mock agentPresets registry service mimicking @deepseek-ai/dsh-agent-preset-registry
const registeredDefinitions = new Map()
const mockAgentPresetsService = {
  definitions: registeredDefinitions,
  register: async (definition) => {
    if (registeredDefinitions.has(definition.id)) {
      throw new Error(`Duplicate agent preset: ${definition.id}`)
    }
    const record = { config: definition, generation: { retired: false } }
    registeredDefinitions.set(definition.id, record)
    let disposed = false
    return async () => {
      if (disposed) return
      disposed = true
      registeredDefinitions.delete(definition.id)
    }
  },
}

const mockFiles = {
  'mock-agent-1.md': '---\nname: Alpha Architect\ndescription: Designs systems\nusecase: System design\n---\n# Alpha Architect Instructions\nYou are Alpha Architect.',
  'mock-agent-2.md': '---\nname: Beta Builder\ndescription: Builds features\nusecase: Feature build\n---\n# Beta Builder Instructions\nYou are Beta Builder.',
}

const mockCtx = {
  fs: {
    resolve: async (p) => tempHome,
    listDir: async () => [
      { name: 'mock-agent-1.md', type: 'file', target: 'mock-agent-1.md' },
      { name: 'mock-agent-2.md', type: 'file', target: 'mock-agent-2.md' },
    ],
    readText: async (t) => mockFiles[t] || '',
  },
  commands: { register: () => () => {} },
  tools: { register: () => () => {} },
  settings: undefined,
  agentPresets: mockAgentPresetsService,
  systemPrompt: { register: () => () => {} },
  effect: (fn) => fn(),
  reflect: {
    provide: () => {},
    get: (key) => (key === 'agentPresets' ? mockAgentPresetsService : undefined),
  },
  get: (key) => (key === 'agentPresets' ? mockAgentPresetsService : undefined),
}

const store = createRosterStore(mockCtx)
store.install(mockCtx)
await store.refreshRoster(tempHome)

assert.equal(store.state.agents.length, 2, 'Two agents loaded into roster')

// 1. Test syncPresets without overwrite
const res1 = await store.syncPresets({ overwrite: false })
assert.equal(res1.ok, true, 'syncPresets must succeed')
assert.ok(res1.message.includes('registered live in DSH Mode Selector'), 'Message must confirm live registration in DSH Mode Selector')
assert.equal(registeredDefinitions.size, 2, 'Both presets registered in agentPresets service')

const alphaRecord = registeredDefinitions.get('mock-agent-1')
assert.ok(alphaRecord, 'mock-agent-1 definition exists')
assert.equal(alphaRecord.config.name, 'Alpha Architect', 'Preset name matches agent name')
assert.equal(alphaRecord.config.description, 'Designs systems', 'Preset description matches agent description')
assert.ok(Array.isArray(alphaRecord.config.plugins), 'Preset has plugins array')
const pluginNames = alphaRecord.config.plugins.map(p => p.name)
assert.ok(pluginNames.includes('@deepseek-ai/dsh-persona'), 'Plugins include dsh-persona')
assert.ok(pluginNames.includes('@deepseek-ai/dsh-tool-fs'), 'Plugins include dsh-tool-fs')
assert.equal(alphaRecord.generation, undefined, 'Generation is undefined initially for lazy activation (zero idle plugins in Cordis)')
assert.equal(typeof alphaRecord._activateLazy, 'function', 'Record provides _activateLazy hook for on-demand mounting')

// 2. Test syncPresets with overwrite (should succeed without duplicate error)
const res2 = await store.syncPresets({ overwrite: true })
assert.equal(res2.ok, true, 'syncPresets with overwrite must succeed cleanly')
assert.equal(registeredDefinitions.size, 2, 'Still 2 presets after overwrite')

// 3. Test deletePreset unregisters from live registry
const delRes = await store.deletePreset('mock-agent-1')
assert.equal(delRes.ok, true, 'deletePreset must succeed')
assert.equal(registeredDefinitions.has('mock-agent-1'), false, 'mock-agent-1 unregistered from agentPresets service')
assert.equal(registeredDefinitions.size, 1, 'Only 1 preset remains')

// 3b. Test deletePresets bulk unregisters from live registry
const bulkDelRes = await store.deletePresets(['mock-agent-2'])
assert.equal(bulkDelRes.ok, true, 'deletePresets bulk must succeed')
assert.equal(registeredDefinitions.has('mock-agent-2'), false, 'mock-agent-2 unregistered from agentPresets service')
assert.equal(registeredDefinitions.size, 0, 'Zero presets remain after bulk deletion')

// 4. Test apply() doesn't access ctx.agentPresets directly without inject
const indexModule = await import(pathToFileURL(path.join(pkgRoot, 'lib', 'index.js')).href)
const apply = indexModule.apply
let injectedPresetsBound = false
const cordisProxyCtx = new Proxy({
  fs: mockCtx.fs,
  commands: mockCtx.commands,
  tools: mockCtx.tools,
  systemPrompt: mockCtx.systemPrompt,
  effect: mockCtx.effect,
  reflect: {
    provide: () => {},
    get: (key) => (key === 'agentPresets' ? mockAgentPresetsService : undefined),
  },
  inject: (services, cb) => {
    if (services.includes('agentPresets')) {
      cb({ agentPresets: mockAgentPresetsService })
      injectedPresetsBound = true
    }
  },
}, {
  get: (target, prop) => {
    if (prop === 'agentPresets') {
      throw new Error('cannot get property "agentPresets" without inject')
    }
    return target[prop]
  }
})

assert.doesNotThrow(() => {
  apply(cordisProxyCtx)
}, 'apply(ctx) must not throw cannot get property "agentPresets" without inject')
assert.equal(injectedPresetsBound, true, 'inject callback was invoked safely')

// Cleanup
fs.rmSync(tempHome, { recursive: true, force: true })
delete process.env.DSH_HOME

console.log('  PASS: Dynamic preset definition matches DSH schema and Cordis plugin list')
console.log('  PASS: Live registration into ctx.agentPresets verified')
console.log('  PASS: Live overwrite without reboot verified')
console.log('  PASS: Preset unregister on delete verified')
console.log('  PASS: apply(ctx) adheres to Cordis injection protocol without throwing')
console.log('PRESETS-REGISTRY GREEN — all tests passed')
process.exit(0)
