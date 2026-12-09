import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Returns a YAML scalar value — bare when safe, single-quoted when not.
 * Matches DSH native preset format: `name: ✍🏽 Universal Scribe` (no quotes).
 * Only quotes when the value:
 *   - is empty
 *   - starts with a YAML indicator character ({, [, >, |, *, &, !, %, @, `)
 *   - starts with a quote character (', ")
 *   - starts or ends with whitespace
 *   - contains `: ` or ` #` (inline YAML comment / mapping)
 *   - looks like a boolean/null literal (true, false, yes, no, null, ~)
 */
function yamlScalar(value) {
  const s = String(value ?? '')
  if (!s) return "''"
  // Bare-unsafe patterns
  if (/^[\s{[>|*&!%@#`'"]/.test(s)) return "'" + s.replace(/'/g, "''") + "'"
  if (/\s$/.test(s)) return "'" + s.replace(/'/g, "''") + "'"
  if (/: | #/.test(s)) return "'" + s.replace(/'/g, "''") + "'"
  if (/^(true|false|yes|no|null|~)$/i.test(s)) return "'" + s + "'"
  return s
}

/**
 * Builds a strict YAML-formatted preset.yml for a DSH agent preset.
 * Outputs ONLY `name` and `description` — no slug, usecase, or other fields.
 * Values are bare YAML scalars (unquoted) unless quoting is required for safety.
 */
export function buildPresetYaml(agent) {
  const displayName = agent.emoji && !agent.name.startsWith(agent.emoji)
    ? `${agent.emoji} ${agent.name}`
    : agent.name
  const name = yamlScalar(displayName ?? 'Agent')
  const description = yamlScalar(agent.description ?? '')
  return `name: ${name}\ndescription: ${description}\n`
}

/**
 * Strips any YAML frontmatter block from markdown body.
 */
export function stripFrontmatter(text) {
  return (text || '').replace(/^---\r?\n[\s\S]*?\r?\n---\s*/, '').trim()
}

/**
 * Builds the array of Cordis plugin entries for dynamic registration into ctx.agentPresets.
 */
export function buildPresetPlugins(agent) {
  const isWin = process.platform === 'win32'
  return [
    {
      id: 'persona',
      name: '@deepseek-ai/dsh-persona',
      config: {
        prefix: stripFrontmatter(agent.body),
        suffix: 'Your working directory is {{cwd}}.',
      },
    },
    {
      id: 'agent-instructions',
      name: '@deepseek-ai/dsh-agent-instructions',
      config: { maxBytes: 65536 },
    },
    {
      id: 'tool-bash',
      name: '@deepseek-ai/dsh-tool-bash',
      disabled: isWin,
    },
    {
      id: 'tool-pwsh',
      name: '@deepseek-ai/dsh-tool-pwsh',
      disabled: !isWin,
    },
    {
      id: 'tool-fs',
      name: '@deepseek-ai/dsh-tool-fs',
    },
    {
      id: 'tool-fs-search',
      name: '@deepseek-ai/dsh-tool-fs-search',
      config: { sampleOverCapGlobResults: false },
    },
    {
      id: 'tool-jobs',
      name: '@deepseek-ai/dsh-tool-jobs',
    },
    {
      id: 'skill-filesystem',
      name: '@deepseek-ai/dsh-skill-filesystem',
    },
    {
      id: 'tool-skill',
      name: '@deepseek-ai/dsh-tool-skill',
    },
    {
      id: 'tool-goal',
      name: '@deepseek-ai/dsh-tool-goal',
    },
    {
      id: 'tool-ask-user',
      name: '@deepseek-ai/dsh-tool-ask-user',
    },
    {
      id: 'tool-todo',
      name: '@deepseek-ai/dsh-tool-todo',
      config: { allowParallelInProgress: true },
    },
    {
      id: 'tool-web',
      name: '@deepseek-ai/dsh-tool-web',
      config: { fetch: false, searchTimeoutMs: 60000 },
    },
  ]
}

/**
 * Builds a complete preset definition for ctx.agentPresets.register().
 */
export function buildPresetDefinition(agent, order = 100) {
  const displayName = agent.emoji && !agent.name.startsWith(agent.emoji)
    ? `${agent.emoji} ${agent.name}`
    : agent.name
  return {
    id: agent.slug,
    name: displayName,
    description: agent.description || agent.usecase || '',
    order,
    plugins: buildPresetPlugins(agent),
  }
}


/**
 * Indents a multi-line string by a given number of spaces, preserving empty lines.
 */
function indentText(text, spaces = 6) {
  const pad = ' '.repeat(spaces)
  return (text || '')
    .split(/\r?\n/)
    .map((line) => (line.length > 0 ? pad + line : ''))
    .join('\n')
}

const CORDIS_BASE_TEMPLATE = `
- id: agent-instructions
  name: '@deepseek-ai/dsh-agent-instructions'
  config:
    maxBytes: 65536

# ── shell ───────────────────────────────────────────────────────────────────

- id: tool-bash
  name: '@deepseek-ai/dsh-tool-bash'
  disabled: !!js process.platform === 'win32'

- id: tool-pwsh
  name: '@deepseek-ai/dsh-tool-pwsh'
  disabled: !!js process.platform !== 'win32'

# ── filesystem ──────────────────────────────────────────────────────────────

- id: tool-fs
  name: '@deepseek-ai/dsh-tool-fs'

- id: tool-fs-search
  name: '@deepseek-ai/dsh-tool-fs-search'
  config:
    sampleOverCapGlobResults: false

# ── background jobs ────────────────────────────────────────────────────────

- id: tool-jobs
  name: '@deepseek-ai/dsh-tool-jobs'

# ── skills ──────────────────────────────────────────────────────────────────

- id: skill-filesystem
  name: '@deepseek-ai/dsh-skill-filesystem'

- id: tool-skill
  name: '@deepseek-ai/dsh-tool-skill'

# ── goals ───────────────────────────────────────────────────────────────────

- id: tool-goal
  name: '@deepseek-ai/dsh-tool-goal'

# ── plan mode ───────────────────────────────────────────────────────────────

- id: planning
  name: cordis:group
  group: true
  isolate:
    planMode: true
  config:
    - id: plan-mode
      name: '@deepseek-ai/dsh-plan-mode'
      config:
        section: |
              You are in plan mode. Stay in plan mode until exit_plan_mode succeeds or the user switches the session mode. Imperative language to implement changes means plan the implementation, not execute it. A user's conversational agreement — including an answer confirming something you asked — approves nothing and does not end plan mode; fold the confirmed decision into the plan and submit it through exit_plan_mode.

              Explore first. Use non-mutating reads, searches, static analysis, and checks to ground the plan in the actual repository. Do not edit or write files, change configuration, run formatters or code generation that rewrites tracked files, commit, or otherwise carry out the plan. Prefer existing functions and patterns over new machinery.

              The tool catalog stays the same across modes for request-cache stability. These plan-mode rules override any later tool description or guidance that suggests using mutation tools; those tools remain listed to keep the tool catalog unchanged. Do not use todo_write to track this planning phase: it tracks implementation after an approved plan, while the plan itself belongs in exit_plan_mode.

              Resolve discoverable facts by inspection. Use ask_user_question only for user-owned choices or material ambiguity that inspection cannot answer. Do not ask the user where code lives or how current behavior works when you can find out.

              Make the plan decision-complete: state the goal and success criteria; group implementation changes by subsystem; identify public API, schema, and data-flow changes; cover edge cases, failure modes, tests, acceptance criteria, and explicit assumptions. Keep it concise enough to review but detailed enough that another engineer can implement it without making design decisions.

              When ready, call exit_plan_mode with the complete plan markdown, starting with a # title. Make exit_plan_mode the only and final tool call in that assistant response: it presents the plan for approval, and implementation begins only in a later step after approval. Do not paste the final plan as a plain reply or ask "should I proceed?" through prose or ask_user_question. If review rejects it, incorporate the feedback and present again. If the review channel is unavailable or aborted, stay in plan mode and ask the user to switch modes manually; do not proceed with implementation.

# ── compaction ──────────────────────────────────────────────────────────────

- id: compaction
  name: cordis:group
  group: true
  isolate:
    compaction: true
    toolResultPruner: true
  config:
    - id: compaction-basic
      name: '@deepseek-ai/dsh-compaction-basic'

    - id: command-compact
      name: '@deepseek-ai/dsh-command-compact'

    - id: tool-result-pruner
      name: '@deepseek-ai/dsh-compaction-tool-result-pruner'
      config:
        thresholdChars: 8192
        headChars: 4096
        tailChars: 1024

# ── delegation and workflows ────────────────────────────────────────────────

- id: delegation
  name: cordis:group
  group: true
  isolate:
    workflowEngine: true
  config:
    - id: tool-subagent-control
      name: '@deepseek-ai/dsh-tool-subagent-control'

    - id: tool-subagent-list-agents
      name: '@deepseek-ai/dsh-tool-subagent-control/list-agents'

    - id: tool-subagent
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: spawn
        toolName: subagent
        backgroundMode: continuable

    - id: tool-subagent-fork
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: fork
        toolName: subagent_fork
        backgroundMode: continuable

    - id: tool-subagent-codex
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: codex
        toolName: subagent_codex
        enableRunInBackground: false
        maxDepth: provider-managed

    - id: tool-subagent-claude-code
      name: '@deepseek-ai/dsh-tool-subagent'
      config:
        provider: claude-code
        toolName: subagent_claude_code
        enableRunInBackground: false
        maxDepth: provider-managed

    - id: workflow-worker-thread
      name: '@deepseek-ai/dsh-workflow-worker-thread'
      config:
        provider: spawn

    - id: tool-workflow
      name: '@deepseek-ai/dsh-tool-workflow'

    - id: tool-ralph
      name: '@deepseek-ai/dsh-tool-ralph'
      config:
        subagentProvider: spawn
        maxRounds: 64

# ── remaining model-facing rows ─────────────────────────────────────────────

- id: tool-ask-user
  name: '@deepseek-ai/dsh-tool-ask-user'

- id: tool-todo
  name: '@deepseek-ai/dsh-tool-todo'
  config:
    allowParallelInProgress: true

# The \`web\` service and its search provider stay in the host composition; only
# the model-facing tool is per-session.
- id: tool-web
  name: '@deepseek-ai/dsh-tool-web'
  config:
    fetch: false
    searchTimeoutMs: 60000
`.trimStart()

/**
 * Builds the complete agent.cordis.yml composition file for an agent preset.
 * Respects strict YAML format with persona block scalar.
 */
export function buildAgentCordisYaml(agent) {
  const header = `# The \`${agent.slug}\` agent preset.\n#\n# AGENT-PLANE composition.\n\n# ── identity ────────────────────────────────────────────────────────────────\n\n- id: persona\n  name: '@deepseek-ai/dsh-persona'\n  config:\n    prefix: |-\n`
  const bodyIndented = indentText(stripFrontmatter(agent.body)) + '\n\n'
  return header + bodyIndented + CORDIS_BASE_TEMPLATE
}

/**
 * Builds a default skill markdown if none exists in .dsh/skills/<slug>/SKILL.md.
 */
export function buildSkillMarkdown(agent) {
  return `---
name: ${agent.slug}
description: ${JSON.stringify(agent.description || agent.name)}
---
# SKILL: ${agent.slug}
> Primary skill for **${agent.name}** (\`${agent.slug}\`).

${agent.usecase ? `## Use Case\n${agent.usecase}\n` : ''}
${agent.description ? `## Description\n${agent.description}\n` : ''}
`
}

/**
 * Synchronizes presets to both <workspace>/.dsh/.agent-presets and ~/.dsh/.agent-presets.
 */
export async function syncAllPresets(options) {
  const { agents, workspaceRoot, overwrite = false, slugs } = options || {}
  const errors = []
  let created = 0
  let skipped = 0

  if (!agents || agents.length === 0) {
    return { ok: true, created: 0, skipped: 0, total: 0, message: 'No agents to convert', errors: [] }
  }

  const slugSet = Array.isArray(slugs) && slugs.length > 0 ? new Set(slugs) : null
  const targetAgents = slugSet ? agents.filter((a) => a && slugSet.has(a.slug)) : agents

  const targetDirs = []
  if (workspaceRoot) {
    targetDirs.push(path.join(workspaceRoot, '.dsh', '.agent-presets'))
  }
  try {
    const homePresetDir = path.join(os.homedir(), '.dsh', '.agent-presets')
    targetDirs.push(homePresetDir)
  } catch (err) {
    errors.push(`Failed to resolve home dir: ${err instanceof Error ? err.message : String(err)}`)
  }

  for (const agent of targetAgents) {
    const slug = agent.slug
    if (!slug) continue

    for (const baseDir of targetDirs) {
      const presetDir = path.join(baseDir, slug)
      const presetYmlPath = path.join(presetDir, 'preset.yml')
      const cordisYmlPath = path.join(presetDir, 'agent.cordis.yml')

      if (!overwrite && fs.existsSync(presetYmlPath)) {
        skipped++
        continue
      }

      try {
        fs.mkdirSync(presetDir, { recursive: true })

        // 1. preset.yml
        fs.writeFileSync(presetYmlPath, buildPresetYaml(agent), 'utf8')

        // 2. agent.cordis.yml
        fs.writeFileSync(cordisYmlPath, buildAgentCordisYaml(agent), 'utf8')

        created++
      } catch (err) {
        errors.push(`${slug} in ${baseDir}: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  }

  const message = `Converted ${created} presets (${skipped} skipped) across ${targetDirs.length} target directories.`
  return {
    ok: errors.length === 0,
    created,
    skipped,
    total: targetAgents.length * targetDirs.length,
    message,
    errors,
  }
}

/**
 * Lists all installed presets across workspace and global ~/.dsh/.agent-presets.
 */
export async function listAllPresets(workspaceRoot) {
  const map = new Map()

  function scanDir(baseDir, location) {
    if (!baseDir || !fs.existsSync(baseDir)) return
    try {
      const entries = fs.readdirSync(baseDir, { withFileTypes: true })
      for (const entry of entries) {
        if (!entry.isDirectory()) continue
        const slug = entry.name
        const presetYml = path.join(baseDir, slug, 'preset.yml')
        if (!fs.existsSync(presetYml)) continue

        let name = slug
        let description = ''
        try {
          const raw = fs.readFileSync(presetYml, 'utf8')
          const nameMatch = raw.match(/^name:[ \t]*(.*)$/m)
          if (nameMatch) name = nameMatch[1].trim().replace(/^['"]|['"]$/g, '')
          const descMatch = raw.match(/^description:[ \t]*(.*)$/m)
          if (descMatch) description = descMatch[1].trim().replace(/^['"]|['"]$/g, '')
        } catch {}

        if (!map.has(slug)) {
          map.set(slug, { slug, name, description, locations: [location] })
        } else {
          const existing = map.get(slug)
          if (!existing.locations.includes(location)) {
            existing.locations.push(location)
          }
        }
      }
    } catch {}
  }

  if (workspaceRoot) {
    scanDir(path.join(workspaceRoot, '.dsh', '.agent-presets'), 'workspace')
  }
  try {
    scanDir(path.join(os.homedir(), '.dsh', '.agent-presets'), 'global')
  } catch {}

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Deletes an agent preset from both the workspace and global ~/.dsh/.agent-presets folders.
 */
export async function deleteAgentPreset(slug, workspaceRoot) {
  if (!slug || typeof slug !== 'string') {
    return { ok: false, deleted: [], message: 'Invalid slug', errors: ['Invalid slug'] }
  }

  const deleted = []
  const errors = []

  const targets = []
  if (workspaceRoot) {
    targets.push({ dir: path.join(workspaceRoot, '.dsh', '.agent-presets', slug), loc: 'workspace' })
  }
  try {
    targets.push({ dir: path.join(os.homedir(), '.dsh', '.agent-presets', slug), loc: 'global' })
  } catch {}

  for (const { dir, loc } of targets) {
    if (fs.existsSync(dir)) {
      try {
        fs.rmSync(dir, { recursive: true, force: true })
        deleted.push(loc)
      } catch (err) {
        errors.push(`Failed to delete ${loc} preset: ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  }

  const ok = errors.length === 0
  const message = deleted.length > 0
    ? `Deleted preset "${slug}" from ${deleted.join(' and ')} presets.`
    : `Preset "${slug}" was not found.`

  return { ok, deleted, message, errors }
}

/**
 * Deletes multiple agent presets in bulk from both the workspace and global ~/.dsh/.agent-presets folders.
 * @param {string[]} slugs
 * @param {string} [workspaceRoot]
 * @returns {Promise<{ ok: boolean, deletedCount: number, slugs: string[], message: string, errors: string[] }>}
 */
export async function deleteAgentPresets(slugs, workspaceRoot) {
  if (!Array.isArray(slugs) || slugs.length === 0) {
    return { ok: true, deletedCount: 0, slugs: [], message: 'No presets to delete', errors: [] }
  }

  const deletedSlugs = []
  const errors = []

  const baseDirs = []
  if (workspaceRoot) {
    baseDirs.push(path.join(workspaceRoot, '.dsh', '.agent-presets'))
  }
  try {
    baseDirs.push(path.join(os.homedir(), '.dsh', '.agent-presets'))
  } catch {}

  for (const slug of slugs) {
    if (!slug || typeof slug !== 'string') continue
    let wasDeleted = false
    for (const baseDir of baseDirs) {
      const dir = path.join(baseDir, slug)
      if (fs.existsSync(dir)) {
        try {
          fs.rmSync(dir, { recursive: true, force: true })
          wasDeleted = true
        } catch (err) {
          errors.push(`Failed to delete preset ${slug}: ${err instanceof Error ? err.message : String(err)}`)
        }
      }
    }
    if (wasDeleted) {
      deletedSlugs.push(slug)
    }
  }

  const ok = errors.length === 0
  const message = deletedSlugs.length > 0
    ? `Deleted ${deletedSlugs.length} preset(s) successfully.`
    : 'No matching preset files found on disk.'

  return { ok, deletedCount: deletedSlugs.length, slugs: deletedSlugs, message, errors }
}
