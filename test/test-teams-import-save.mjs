import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { default: AgentRosterRemote } = await import(pathToFileURL(path.join(pkgRoot, 'lib', 'remote.js')).href)
const storeChunk = fs.readdirSync(path.join(pkgRoot, 'lib')).find(f => f.startsWith('roster-store-') && f.endsWith('.js'))
const storeModule = await import(pathToFileURL(path.join(pkgRoot, 'lib', storeChunk)).href)
const createRosterStore = storeModule.n || storeModule.createRosterStore
const ROSTER_SERVICE = storeModule.t || storeModule.ROSTER_SERVICE || 'agentRosterStore'

console.log('--- TEST SUITE: test-teams-import-save.mjs ---')

// 1. Setup temporary home and mock context
const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-test-'))
process.env.DSH_HOME = tempHome

const mockCtx = {
  fs: {
    resolve: async () => tempHome,
    listDir: async () => [],
    readText: async () => '',
  },
  commands: { register: () => () => {} },
  tools: { register: () => () => {} },
  settings: undefined,
  systemPrompt: { register: () => () => {} },
  effect: (fn) => fn(),
  reflect: {
    provide: (key, val) => {
      mockCtx[key] = val
    },
    get: (key) => mockCtx[key],
  },
  get: (key) => mockCtx[key],
}

const store = createRosterStore(mockCtx)
mockCtx.reflect.provide(ROSTER_SERVICE, store)
store.install(mockCtx)

const remote = new AgentRosterRemote(mockCtx)

// 2. Test importing teams with unknown agent slugs
const sampleImport = [
  {
    id: 'team-alpha',
    name: 'Alpha Squad',
    agents: ['future-agent-1', 'future-agent-2'],
  },
  {
    id: 'team-beta',
    name: 'Beta Squad',
    agents: ['future-agent-3'],
  },
]

const importRes = await remote.setTeamsImport(sampleImport)
assert.equal(importRes.ok, true, 'setTeamsImport must succeed on unknown slugs')
assert.equal(importRes.teams.length, 2, 'two teams imported')

// 3. Test getTeams and getTeamsExport
const retrieved = await remote.getTeams()
assert.equal(retrieved.length, 2, 'getTeams returns 2 teams')
assert.equal(retrieved[0].name, 'Alpha Squad', 'team-alpha name preserved')
assert.deepEqual(retrieved[0].agents, ['future-agent-1', 'future-agent-2'], 'unknown slugs preserved')

const exported = await remote.getTeamsExport()
assert.equal(exported.length, 2, 'getTeamsExport returns 2 teams')

// 4. Verify disk persistence
const settingsFile = path.join(tempHome, 'dsh-custom-agents-settings.json')
assert.ok(fs.existsSync(settingsFile), 'settings file written to disk')
const diskContent = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
assert.equal(diskContent.teams.length, 2, 'disk contains 2 teams')

// 5. Test setTeams with direct save
const updatedTeams = [
  ...sampleImport,
  { id: 'team-gamma', name: 'Gamma Squad', agents: ['future-agent-4'] },
]
const saveRes = await remote.setTeams(updatedTeams)
assert.equal(saveRes.ok, true, 'setTeams must succeed')
const afterSave = await remote.getTeams()
assert.equal(afterSave.length, 3, 'getTeams returns 3 teams after setTeams')

// 6. Test with real user template if present
const templatePath = 'C:\\Users\\nomvu\\OneDrive\\Desktop\\ecomach\\to sync\\Team templates\\dsh-custom-agents-teams.json'
if (fs.existsSync(templatePath)) {
  const realTemplate = JSON.parse(fs.readFileSync(templatePath, 'utf8'))
  const realImportRes = await remote.setTeamsImport(realTemplate)
  assert.equal(realImportRes.ok, true, 'importing 35-team template must succeed')
  const diskAfterReal = JSON.parse(fs.readFileSync(settingsFile, 'utf8'))
  assert.equal(diskAfterReal.teams.length, realTemplate.length, 'all 35 template teams persisted to disk')
  console.log(`  PASS: Real template import verified (${realTemplate.length} teams persisted)`)
}

// Cleanup
fs.rmSync(tempHome, { recursive: true, force: true })
delete process.env.DSH_HOME

console.log('TEAMS-IMPORT-SAVE GREEN — all tests passed')
process.exit(0)

