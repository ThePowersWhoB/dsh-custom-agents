import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const storeChunk = fs.readdirSync(path.join(pkgRoot, 'lib')).find(f => f.startsWith('roster-store-') && f.endsWith('.js'))
const storeModule = await import(pathToFileURL(path.join(pkgRoot, 'lib', storeChunk)).href)
const createRosterStore = storeModule.n || storeModule.createRosterStore

console.log('--- TEST SUITE: test-teamwork-commands.mjs ---')

const registeredCommands = new Map()

const mockFs = {
  '.dsh/agents': [
    { name: 'mock-agent.md', type: 'file', target: 'agent1' },
  ],
  '.dsh/commands': [
    { name: 'base-cmd.md', type: 'file', target: 'cmd-base' },
    { name: 'shared-cmd.md', type: 'file', target: 'cmd-shared-base' },
  ],
  '.dsh/skills': [
    { name: 'teamwork', type: 'directory', target: 'dir-teamwork' },
  ],
  '.dsh/skills/teamwork/commands': [
    { name: 'academic-dean-curriculum-build.md', type: 'file', target: 'cmd-teamwork-1' },
    { name: 'accounting-manager-operate.md', type: 'file', target: 'cmd-teamwork-2' },
    { name: 'shared-cmd.md', type: 'file', target: 'cmd-shared-teamwork' },
  ],
}

const mockFiles = {
  agent1: '---\nname: Mock Agent\ndescription: A mock\n---\nAgent instructions',
  'cmd-base': '---\ndescription: Base workspace command\nargument-hint: [arg]\n---\nExecute base command',
  'cmd-shared-base': '---\ndescription: Shared command from base\n---\nExecute base shared',
  'cmd-shared-teamwork': '---\ndescription: Shared command from teamwork\n---\nExecute teamwork shared',
  'cmd-teamwork-1': '---\ndescription: Academic Dean curriculum build\nargument-hint: <course-id>\n---\n@academic-dean-lms\nExecute curriculum',
  'cmd-teamwork-2': '---\ndescription: Accounting Manager operate\nargument-hint: <period>\n---\n@accounting-manager\nRun accounting',
}

const mockCtx = {
  fs: {
    resolve: async (p) => {
      const normalized = p.replace(/\\/g, '/')
      if (mockFs[normalized]) return normalized
      throw new Error(`ENOENT: no such directory ${p}`)
    },
    listDir: async (target) => {
      return mockFs[target] || []
    },
    readText: async (target) => {
      if (mockFiles[target] !== undefined) return mockFiles[target]
      throw new Error(`ENOENT: no such file target ${target}`)
    },
  },
  commands: {
    register: (opts) => {
      registeredCommands.set(opts.name, opts)
      return () => { registeredCommands.delete(opts.name) }
    },
  },
  tools: { register: () => () => {} },
  settings: undefined,
  systemPrompt: { register: () => () => {} },
  effect: (fn) => fn(),
  reflect: { provide: () => {} },
  get: () => undefined,
}

const store = createRosterStore(mockCtx)
store.install(mockCtx)

await store.refreshRoster('/mock/workspace')

const state = store.getState()
const commandIds = state.commands.map(c => c.id)

// Verify discovery
assert.ok(commandIds.includes('base-cmd'), 'Must include commands from .dsh/commands')
assert.ok(commandIds.includes('academic-dean-curriculum-build'), 'Must include commands from .dsh/skills/teamwork/commands')
assert.ok(commandIds.includes('accounting-manager-operate'), 'Must include accounting-manager-operate from teamwork')

// Verify deduplication: shared-cmd should come from .dsh/commands
const shared = state.commands.find(c => c.id === 'shared-cmd')
assert.ok(shared, 'shared-cmd must exist')
assert.equal(shared.description, 'Shared command from base', 'Base command takes precedence over teamwork')

// Verify registered in ctx.commands
assert.ok(registeredCommands.has('base-cmd'), 'base-cmd registered in ctx.commands')
assert.ok(registeredCommands.has('academic-dean-curriculum-build'), 'academic-dean-curriculum-build registered in ctx.commands')
assert.ok(registeredCommands.has('accounting-manager-operate'), 'accounting-manager-operate registered in ctx.commands')

// Verify execution
const cmdHandler = registeredCommands.get('academic-dean-curriculum-build').handler
const result = await cmdHandler()
assert.ok(result.text.includes('@academic-dean-lms'), 'Command handler returns body with @agent mention')

console.log(`  PASS: Found ${state.commands.length} commands across .dsh/commands and .dsh/skills/teamwork/commands`)
console.log('TEAMWORK-COMMANDS GREEN — all tests passed')
process.exit(0)
