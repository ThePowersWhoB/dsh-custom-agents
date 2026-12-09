#!/usr/bin/env node
// Standalone CLI script to convert all .dsh/agents/*.md in the workspace into DSH agent presets.
// Supports --overwrite to refresh existing presets and custom --workspace path.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { syncAllPresets } from '../lib/presets.js'
import { parseAgentFile } from '../src/parse.mjs'

const args = process.argv.slice(2)
const overwrite = args.includes('--overwrite')
const workspaceArg = args.find((a) => a.startsWith('--workspace='))?.slice('--workspace='.length)

const root = workspaceArg
  ? path.resolve(workspaceArg)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')

console.log(`\n=== DSH Agent Presets Generator ===`)
console.log(`Workspace: ${root}`)
console.log(`Overwrite: ${overwrite}\n`)

const agentsDir = path.join(root, '.dsh', 'agents')
if (!fs.existsSync(agentsDir)) {
  console.error(`Error: .dsh/agents directory not found at ${agentsDir}`)
  process.exit(1)
}

const files = fs.readdirSync(agentsDir).filter((f) => f.endsWith('.md'))
console.log(`Found ${files.length} agent files in ${agentsDir}`)

const agents = []
for (const file of files) {
  const slug = file.replace(/\.md$/, '')
  try {
    const content = fs.readFileSync(path.join(agentsDir, file), 'utf8')
    const agent = parseAgentFile(slug, content)
    agents.push(agent)
  } catch (err) {
    console.warn(`Warning: failed to parse ${file}:`, err.message)
  }
}

console.log(`Parsed ${agents.length} agents. Converting to presets...`)

const result = await syncAllPresets({
  agents,
  workspaceRoot: root,
  overwrite,
})

console.log(`\nResult: ${result.message}`)
if (result.errors && result.errors.length > 0) {
  console.error(`Encountered ${result.errors.length} errors:`)
  result.errors.slice(0, 10).forEach((e) => console.error('  -', e))
  if (result.errors.length > 10) console.error(`  ... and ${result.errors.length - 10} more.`)
}

console.log(`Done!`)
