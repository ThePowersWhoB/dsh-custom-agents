// Test for v0.9.0 presets management:
// 1. buildPresetYaml formats as bare unquoted scalars with name & description only
// 2. buildAgentCordisYaml strips frontmatter
// 3. listAllPresets discovers presets
// 4. deleteAgentPreset deletes from workspace and global locations
// 5. syncPresets / deletePreset via store
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  buildPresetYaml,
  buildAgentCordisYaml,
  listAllPresets,
  deleteAgentPreset,
  deleteAgentPresets,
  syncAllPresets,
} from '../src/preset-generator.mjs'

let fail = 0
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail))
  if (!cond) fail++
}

console.log('== Presets Management Tests ==')

// 1. YAML Formatting: extracts only name and description as bare unquoted scalars
const agent1 = {
  slug: 'universal-scribe',
  name: 'Universal Scribe',
  emoji: '✍🏽',
  description: 'Ingests docs (Contracts/Books), manages personalization via Planning With Files, and researches suggestions for missing content.',
  usecase: 'Use this mode to finalize contracts...',
  body: '---\nslug: universal-scribe\nname: ✍🏽 Universal Scribe\n---\n\n# Universal Scribe Agent Instructions\n\nPrompt instructions here.',
}
const yaml1 = buildPresetYaml(agent1)
ok('preset.yml contains name', yaml1.includes('name: ✍🏽 Universal Scribe'))
ok('preset.yml contains description', yaml1.includes('description: Ingests docs (Contracts/Books)'))
ok('preset.yml has NO JSON double quotes around bare values', !yaml1.includes('name: "') && !yaml1.includes('description: "'))
ok('preset.yml does NOT include slug field', !/^slug:/m.test(yaml1))
ok('preset.yml does NOT include usecase field', !/^usecase:/m.test(yaml1))

// 2. Cordis Composition: persona text strips frontmatter, uses prefix: |- (new DSH schema), and does not include team-dispatcher
const cordis1 = buildAgentCordisYaml(agent1)
ok('agent.cordis.yml strips frontmatter from persona', !cordis1.includes('slug: universal-scribe\nname: ✍🏽 Universal Scribe'))
ok('agent.cordis.yml contains persona body text', cordis1.includes('Prompt instructions here.'))
ok('agent.cordis.yml uses prefix: |- for persona config (new DSH schema)', cordis1.includes("name: '@deepseek-ai/dsh-persona'\n  config:\n    prefix: |-"))
ok('agent.cordis.yml does NOT use text: |- for persona config', !cordis1.includes("name: '@deepseek-ai/dsh-persona'\n  config:\n    text: |-"))
ok('agent.cordis.yml does NOT contain team-dispatcher.js', !cordis1.includes('team-dispatcher.js'))
ok('agent.cordis.yml does NOT contain customSkillDirs for non-existent skills', !cordis1.includes('customSkillDirs'))

// 3. File operations in temporary workspace and global directories
const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-test-presets-'))
const wsRoot = path.join(tmpBase, 'workspace')
const wsPresets = path.join(wsRoot, '.dsh', '.agent-presets')
fs.mkdirSync(wsPresets, { recursive: true })

// Test syncAllPresets into wsRoot
const syncRes = await syncAllPresets({
  agents: [agent1],
  workspaceRoot: wsRoot,
  overwrite: true,
})
ok('syncAllPresets succeeds', syncRes.ok === true)
const wsPresetYml = path.join(wsPresets, 'universal-scribe', 'preset.yml')
const wsCordisYml = path.join(wsPresets, 'universal-scribe', 'agent.cordis.yml')
ok('workspace preset.yml created', fs.existsSync(wsPresetYml))
ok('workspace agent.cordis.yml created', fs.existsSync(wsCordisYml))
ok('skills folder is NOT created', !fs.existsSync(path.join(wsPresets, 'universal-scribe', 'skills')))
ok('SKILL.md file is NOT created', !fs.existsSync(path.join(wsPresets, 'universal-scribe', 'skills', 'SKILL.md')))

// Test listAllPresets discovers the preset
const listed = await listAllPresets(wsRoot)
const found = listed.find((p) => p.slug === 'universal-scribe')
ok('listAllPresets finds universal-scribe', !!found)
ok('listAllPresets includes name', found && found.name.includes('Universal Scribe'))
ok('listAllPresets reports location', found && found.locations.includes('workspace'))

// Test deleteAgentPreset removes from workspace
const delRes = await deleteAgentPreset('universal-scribe', wsRoot)
ok('deleteAgentPreset reports success', delRes.ok === true)
ok('workspace preset dir removed', !fs.existsSync(path.join(wsPresets, 'universal-scribe')))

// Test deleteAgentPresets (bulk deletion)
const agent2 = { slug: 'bulk-agent-1', name: 'Bulk Agent 1', description: 'Desc 1', body: 'Body 1' }
const agent3 = { slug: 'bulk-agent-2', name: 'Bulk Agent 2', description: 'Desc 2', body: 'Body 2' }
await syncAllPresets({ agents: [agent2, agent3], workspaceRoot: wsRoot, overwrite: true })
ok('bulk agent 1 created', fs.existsSync(path.join(wsPresets, 'bulk-agent-1')))
ok('bulk agent 2 created', fs.existsSync(path.join(wsPresets, 'bulk-agent-2')))

const bulkDelRes = await deleteAgentPresets(['bulk-agent-1', 'bulk-agent-2'], wsRoot)
ok('deleteAgentPresets reports success', bulkDelRes.ok === true)
ok('deleteAgentPresets deletedCount is 2', bulkDelRes.deletedCount === 2)
ok('bulk-agent-1 dir removed', !fs.existsSync(path.join(wsPresets, 'bulk-agent-1')))
ok('bulk-agent-2 dir removed', !fs.existsSync(path.join(wsPresets, 'bulk-agent-2')))

// Clean up test dir
try {
  fs.rmSync(tmpBase, { recursive: true, force: true })
} catch {}

console.log(fail === 0 ? '\nPRESETS-MANAGEMENT GREEN — format conformance, listing, and deletion verified\n' : `\n${fail} PRESETS-MANAGEMENT FAILURE(S)\n`)
process.exit(fail === 0 ? 0 : 1)
