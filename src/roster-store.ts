// Roster store — ALL host-side state and behavior per PRD v0.3 §5, v0.3.0:
// group broadcast removed (user decision). Single orchestrator flow: the parent
// summons ONE expert as a real subagent and keeps the task + final answer.
// v0.3.1: the roster is resolved relative to the SESSION WORKSPACE, not the
// server launch directory. ctx.fs.resolve defaults to the fs provider config
// cwd (process.cwd()); the model-facing fs tools pass { cwd: sessionCwd } and we
// must do the same so .dsh/agents is found regardless of how the server started.
// v0.6.0: teams are SETTINGS-backed and settings is the ONLY source for division.
// Agent files never reference a department; AGENT_ROSTER.md is NOT read at all.
// Division = settingsMap[slug] ?? 'Other'. Robust to empty/removed/re-added
// .dsh/agents files because assignment is additive over the live roster.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import Schema from '@deepseek-ai/schemastery'
import { parseAgentFile, parseCommandFile, validateCommandName } from './parse.mjs'
import {
  syncAllPresets,
  listAllPresets,
  deleteAgentPreset,
  deleteAgentPresets,
  buildPresetDefinition,
  type SyncPresetsResult,
  type PresetInfo,
  type DeletePresetResult,
  type BulkDeletePresetResult,
} from './preset-generator.mjs'

export interface AgentPresetDefinition {
  id: string
  name: string
  description?: string
  order?: number
  plugins: any[]
}

export interface AgentPresetsServiceLike {
  register(definition: AgentPresetDefinition): Promise<() => Promise<void>>
  definitions?: Map<string, any>
  list?(): Promise<any[]>
}

export interface AgentEntry { slug: string; name: string; emoji: string; description: string; usecase: string; body: string; division?: string }
export interface CommandEntry { id: string; name: string; description: string; argumentHint: string; body: string }
export interface RosterState {
  selected: string | null
  agents: AgentEntry[]
  commands: CommandEntry[]
  ready: boolean
  errors: string[]
  workspaceRoot: string | null
}

/** Service key under which apply() provides the store (template pattern: ctx.reflect.provide). */
export const ROSTER_SERVICE = 'agentRosterStore'

// ---- settings-backed teams (v0.6.0) ----
export const SETTINGS_NAMESPACE = 'dsh-custom-agents'
export interface TeamConfig { id: string; name: string; agents: string[] }
export interface RosterSettings { teams: TeamConfig[]; selectedByWorkspace: Record<string, string> }
/** schemastery schema: { teams: [{ id, name, agents: [slug] }], selectedByWorkspace: { [workspaceRoot]: slug } } */
export const teamsSchema: Schema = Schema.object({
  teams: Schema.array(Schema.object({
    id: Schema.string().required(),
    name: Schema.string().required(),
    agents: Schema.array(Schema.string()).default([]),
  })).default([]),
  selectedByWorkspace: Schema.dict(Schema.string()).default({}),
})

/** Host settings provider face (ctx.settings) — the SettingsProvider subset we use. */
export interface SettingsProviderLike {
  register(namespace: string, schema: unknown, options?: Record<string, unknown>): SettingsScopeLike
}
export interface SettingsScopeLike {
  get(): unknown
  watch(cb: (next: unknown, prev: unknown) => void): () => void
  update(patch: object): Promise<void>
}

export interface FsResolveOpts { cwd?: string; signal?: AbortSignal }
export interface HostContext {
  fs: { resolve(path: string, opts?: FsResolveOpts): Promise<unknown>; listDir(target: unknown): Promise<Array<{ name: string; type: string; target: unknown }>>; readText(target: unknown): Promise<string> }
  get(key: string): unknown
  commands: { register(options: Record<string, unknown>): () => void }
  subagents?: { list(): string[]; getProvider?(name: string): { prepareContinuable?: (...args: any[]) => any; capabilities?: { persona?: boolean; toolFilter?: boolean } } | undefined; start(provider: string, options: Record<string, unknown>): Promise<any>; startContinuable(options: Record<string, unknown>): Promise<any> }
  tools: { register(tool: unknown): () => void }
  settings?: SettingsProviderLike
  agentPresets?: AgentPresetsServiceLike
  systemPrompt?: {
    section(options: {
      name: string
      order?: number
      text: (context: any) => string | Promise<string>
    }): () => void
  }
  on?(event: string, handler: (payload: any, next: () => Promise<any>) => Promise<any>): void
  effect(factory: () => unknown, label?: string): unknown
  reflect: {
    provide(key: string, value: unknown): unknown
    get?(name: string, strict?: boolean): unknown
  }
  inject?(services: string[], callback: (scoped: any) => void): void
}

export interface RosterStore {
  readonly state: RosterState
  refreshRoster(cwd?: string): Promise<void>
  handleRefreshError(error: unknown): void
  install(ctx: HostContext): void
  bindAgentPresets(service: AgentPresetsServiceLike): void
  expandMentions(text: string): string
  /** v0.7.5: route a user text block to the selected agent (deprecated: returns text unmodified in v0.9.0). */
  routeSelected(text: string): string
  /** v0.8.1: expose delegationPacket for the behavioral self-summon-loop test. */
  delegationPacketForTest(agent: AgentEntry, task: string): string
  getState(): unknown
  select(slug: string | null): unknown
  refresh(cwd?: string): Promise<unknown>
  getCommandBody(id: string): unknown
  ensureRoster(cwd?: string): Promise<void>
  /** v0.6.0: settings-backed teams host RPC surface. */
  getTeams(): TeamConfig[]
  setTeams(teams: TeamConfig[]): Promise<unknown>
  /** v0.7.0: export/import team config as a bare [{id,name,agents:[slug]}] array. */
  getTeamsExport(): TeamConfig[]
  setTeamsImport(teams: unknown): Promise<unknown>
  /** v0.9.0: sync agents from .dsh/agents to presets in workspace and global ~/.dsh/.agent-presets */
  syncPresets(options?: unknown): Promise<SyncPresetsResult>
  /** v0.9.0: list all installed agent presets across workspace and global ~/.dsh/.agent-presets */
  listPresets(): Promise<PresetInfo[]>
  /** v0.9.0: delete an agent preset from both workspace and global ~/.dsh/.agent-presets */
  deletePreset(slug: string): Promise<DeletePresetResult>
  /** v0.9.2: bulk delete agent presets from workspace and global locations */
  deletePresets(slugs: string[]): Promise<BulkDeletePresetResult>
}

export function createRosterStore(ctx: HostContext): RosterStore {
  const state: RosterState = { selected: null, agents: [], commands: [], ready: false, errors: [], workspaceRoot: null }
  let commandDisposers: Array<() => void> = []
  let refreshTimer: ReturnType<typeof setTimeout> | null = null
  let teamsScope: SettingsScopeLike | null = null
  let liveAgentPresetsService: AgentPresetsServiceLike | null = null
  const registeredPresetDisposers = new Map<string, () => Promise<void>>()

  function resolveAgentPresetsService(): AgentPresetsServiceLike | null {
    if (liveAgentPresetsService) return liveAgentPresetsService
    try {
      if (typeof ctx.reflect?.get === 'function') {
        const found = ctx.reflect.get('agentPresets') as AgentPresetsServiceLike | undefined
        if (found) return found
      }
    } catch {}
    if (typeof ctx.get === 'function') {
      try {
        const found = ctx.get('agentPresets') as AgentPresetsServiceLike | undefined
        if (found) return found
      } catch {}
    }
    return null
  }

  // The session workspace: an explicit cwd (from the client RPC, which knows
  // its own session, or from a tool exec via exec.agent.session.header.cwd)
  // wins and is threaded into fs.resolve. The host must NEVER read ctx.sessions
  // — that service is client-only and accessing it on the host throws
  // 'cannot get property "sessions" without inject' (verified: ISessions lives
  // in dsh-api-session-controller client types; the host has sessionController).
  function resolveWorkspaceRoot(provided?: string): string | undefined {
    // RPC path: the client passes its session workspace cwd. Tool path: the
    // exec context supplies exec.agent.session.header.cwd. Last-resort: reuse
    // the last known good workspace rather than landing on process.cwd().
    if (provided) return provided
    return state.workspaceRoot ?? undefined
  }

  function settingsFilePath(): string {
    const dshDir = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh')
    return path.join(dshDir, 'dsh-custom-agents-settings.json')
  }

  // ---- settings-backed teams (v0.6.0) ----
  // slug -> team.name from the settings namespace. Settings is the ONLY source
  // for division (AGENT_ROSTER.md is never read).
  function settingsAssignment(): Record<string, string> {
    const map: Record<string, string> = {}
    try {
      const value = readRosterSettings()
      for (const team of value?.teams ?? []) {
        for (const slug of team.agents ?? []) map[slug] = team.name
      }
    } catch {
      // settings service unavailable/degenerate — no division (agents land in 'Other')
    }
    return map
  }

  // ---- selected-agent persistence (v0.7.6) ----
  // The selected agent used to live only in in-memory RosterState, resetting on
  // every host restart / new session. The user wants it to PERSIST so they can pick
  // a different agent in each session/workspace and keep chatting with that agent
  // until they deselect. We persist it PER WORKSPACE root in the same settings
  // namespace teams use (persists across restart): selectedByWorkspace[root]=slug.
  // Hydrate on workspace-root transition (on a fresh store the root is new, so the
  // persisted selection is restored); persist on select; remove on deselect.
  let hydrationRoot: string | null = null
  function readRosterSettings(): RosterSettings {
    let scopeTeams: TeamConfig[] | undefined
    let scopeSelected: Record<string, string> | undefined
    if (teamsScope && typeof teamsScope.get === 'function') {
      try {
        const v = teamsScope.get() as Partial<RosterSettings> | undefined
        if (v && typeof v === 'object') {
          if (Array.isArray(v.teams) && v.teams.length > 0) scopeTeams = v.teams
          if (v.selectedByWorkspace && typeof v.selectedByWorkspace === 'object') scopeSelected = v.selectedByWorkspace
        }
      } catch {}
    }

    let fileTeams: TeamConfig[] = []
    let fileSelected: Record<string, string> = {}
    try {
      const file = settingsFilePath()
      if (fs.existsSync(file)) {
        const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<RosterSettings>
        if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.teams)) fileTeams = parsed.teams
          if (parsed.selectedByWorkspace && typeof parsed.selectedByWorkspace === 'object') fileSelected = parsed.selectedByWorkspace
        }
      }
    } catch (e: unknown) {
      state.errors.push('readRosterSettings: ' + (e instanceof Error ? e.message : String(e)))
    }

    const mergedTeams = scopeTeams ?? fileTeams
    const mergedSelected = { ...fileSelected, ...(scopeSelected ?? {}) }
    return { teams: mergedTeams, selectedByWorkspace: mergedSelected }
  }
  function persistSettings(settings: RosterSettings): void {
    try {
      const file = settingsFilePath()
      const dir = path.dirname(file)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(file, JSON.stringify(settings, null, 2), 'utf8')
    } catch (e: unknown) {
      state.errors.push('persistSettings: ' + (e instanceof Error ? e.message : String(e)))
    }

    try {
      if (teamsScope && typeof teamsScope.update === 'function') void teamsScope.update(settings).catch(() => {})
    } catch {
      // settings service unavailable — selection still works in-memory for this session
    }
  }
  function persistSelected(slug: string | null): void {
    const root = state.workspaceRoot
    if (!root) return // no known workspace root — cannot key the persistence
    const settings = readRosterSettings()
    const map = { ...(settings.selectedByWorkspace ?? {}) }
    if (slug) map[root] = slug
    else delete map[root]
    persistSettings({ teams: settings.teams, selectedByWorkspace: map })
  }
  function hydrateSelected(root: string | undefined): void {
    if (!root) return
    const persisted = readRosterSettings().selectedByWorkspace?.[root]
    state.selected = persisted && agentBySlug(persisted) ? persisted : null
  }

  function ensureLazyPresetActivation(service: any): void {
    if (!service || (service as any).__lazyPresetHooked) return
    ;(service as any).__lazyPresetHooked = true
    const originalRetain = typeof service.retain === 'function' ? service.retain.bind(service) : null
    if (originalRetain) {
      service.retain = async function (id: string) {
        const rec = this.definitions?.get(id)
        if (rec && rec.generation === undefined && typeof rec._activateLazy === 'function') {
          try {
            await rec._activateLazy()
          } catch (err: unknown) {
            rec.broken = err instanceof Error ? err.message : String(err)
          }
        }
        return originalRetain(id)
      }
    }
  }

  function registerLazyPreset(service: any, agent: AgentEntry, order: number): (() => Promise<void>) {
    ensureLazyPresetActivation(service)
    const slug = agent.slug
    const def = buildPresetDefinition(agent, order)

    if (service.definitions && typeof service.definitions.set === 'function') {
      const record: any = {
        config: def,
        context: service.ctx || ctx,
        ready: Promise.resolve(),
        generation: undefined,
        _activateLazy: async function () {
          if (this.generation !== undefined) return
          if (typeof service.activate === 'function') {
            await service.activate(this)
          }
        },
      }
      service.definitions.set(slug, record)
      const unregister = async () => {
        service.definitions.delete(slug)
        if (record.generation !== undefined) {
          record.generation.retired = true
          await (service as any).collect?.(record.generation)?.catch?.(() => {})
        }
      }
      registeredPresetDisposers.set(slug, unregister)
      return unregister
    } else if (typeof service.register === 'function') {
      // Fallback for mock environments without definitions Map
      let unregFn: (() => Promise<void>) = async () => {}
      void service.register(def).then((unreg: any) => {
        if (typeof unreg === 'function') {
          unregFn = unreg
          registeredPresetDisposers.set(slug, unreg)
        }
      }).catch(() => {})
      return async () => { await unregFn() }
    }
    return async () => {}
  }

  async function restoreDiskPresetsToRegistry(root?: string): Promise<void> {
    const service = resolveAgentPresetsService()
    if (!service) return
    try {
      ensureLazyPresetActivation(service)
      const diskPresets = await listAllPresets(root)
      for (let i = 0; i < diskPresets.length; i++) {
        const p = diskPresets[i]
        if (registeredPresetDisposers.has(p.slug) || (service.definitions?.has(p.slug) ?? false)) continue
        const agent = agentBySlug(p.slug)
        if (agent) {
          try {
            registerLazyPreset(service, agent, 100 + i)
          } catch {}
        }
      }
    } catch {}
  }

  // ---- roster refresh ----
  let activeRefreshPromise: Promise<void> | null = null

  async function refreshRoster(cwd?: string): Promise<void> {
    if (activeRefreshPromise) return activeRefreshPromise
    activeRefreshPromise = doRefreshRoster(cwd).finally(() => {
      activeRefreshPromise = null
    })
    return activeRefreshPromise
  }

  async function doRefreshRoster(cwd?: string): Promise<void> {
    const root = resolveWorkspaceRoot(cwd)
    state.workspaceRoot = root ?? null
    const opts = root ? { cwd: root } : undefined
    const agents: AgentEntry[] = []
    const errors: string[] = []

    // 1. Scan agents from .dsh/agents
    try {
      const target = await ctx.fs.resolve('.dsh/agents', opts)
      const entries = await ctx.fs.listDir(target)
      const mdEntries = entries.filter((e) => (e.type === 'file' || !e.type) && e.name.endsWith('.md'))
      const BATCH = 32
      for (let i = 0; i < mdEntries.length; i += BATCH) {
        const chunk = mdEntries.slice(i, i + BATCH)
        await Promise.all(chunk.map(async (entry) => {
          const id = entry.name.replace(/\.md$/, '')
          try {
            const text = await ctx.fs.readText(entry.target)
            agents.push(parseAgentFile(id, text))
          } catch (error: unknown) {
            errors.push(`.dsh/agents/${entry.name}: ${error instanceof Error ? error.message : String(error)}`)
          }
        }))
      }
    } catch (error: unknown) {
      errors.push(`.dsh/agents: ${error instanceof Error ? error.message : String(error)}`)
    }
    agents.sort((a, b) => a.slug.localeCompare(b.slug))

    // 2. Scan commands from .dsh/commands, .dsh/skills/teamwork/commands, and any .dsh/skills/*/commands
    const commandDirs = ['.dsh/commands', '.dsh/skills/teamwork/commands']
    try {
      const skillsTarget = await ctx.fs.resolve('.dsh/skills', opts)
      const skillEntries = await ctx.fs.listDir(skillsTarget)
      for (const se of skillEntries) {
        if (se.type === 'directory' || se.type === 'dir') {
          const skillCmdDir = `.dsh/skills/${se.name}/commands`
          if (!commandDirs.includes(skillCmdDir)) {
            commandDirs.push(skillCmdDir)
          }
        }
      }
    } catch {}

    const commandMap = new Map<string, CommandEntry>()
    for (const dir of commandDirs) {
      try {
        const target = await ctx.fs.resolve(dir, opts)
        const entries = await ctx.fs.listDir(target)
        const mdEntries = entries.filter((e) => (e.type === 'file' || !e.type) && e.name.endsWith('.md'))
        const BATCH = 32
        for (let i = 0; i < mdEntries.length; i += BATCH) {
          const chunk = mdEntries.slice(i, i + BATCH)
          await Promise.all(chunk.map(async (entry) => {
            const id = entry.name.replace(/\.md$/, '')
            if (!validateCommandName(id)) {
              errors.push(`command name invalid: ${id}`)
              return
            }
            if (commandMap.has(id)) return
            try {
              const text = await ctx.fs.readText(entry.target)
              if (!commandMap.has(id)) {
                commandMap.set(id, parseCommandFile(id, text))
              }
            } catch (error: unknown) {
              errors.push(`${dir}/${entry.name}: ${error instanceof Error ? error.message : String(error)}`)
            }
          }))
        }
      } catch (error: unknown) {
        if (dir === '.dsh/commands' && !String(error).includes('ENOENT')) {
          errors.push(`${dir}: ${error instanceof Error ? error.message : String(error)}`)
        }
      }
    }
    const commands = Array.from(commandMap.values()).sort((a, b) => a.id.localeCompare(b.id))

    // Division (team) resolution, SETTINGS-ONLY (v0.6.0): settings assignment is
    // the sole source. AGENT_ROSTER.md is NOT read. Settings is additive over the
    // live roster, so a removed agent slug is simply absent here and a re-added
    // one re-joins its team cleanly; an empty .dsh/agents yields agents=[] with no
    // crash; an unassigned agent lands in 'Other'.
    const settingsMap = settingsAssignment()
    state.agents = agents.map((a) => ({ ...a, division: settingsMap[a.slug] ?? 'Other' }))
    state.commands = commands
    state.errors = errors
    state.ready = true
    // v0.7.6: restore the persisted selected agent for this workspace on a
    // workspace-root transition (fresh boot of this store, or a workspace switch).
    if (hydrationRoot !== state.workspaceRoot) {
      hydrationRoot = state.workspaceRoot
      hydrateSelected(state.workspaceRoot ?? undefined)
    }
    syncCommands()
    void restoreDiskPresetsToRegistry(state.workspaceRoot ?? undefined).catch(() => {})
    scheduleRetry()
  }

  // Refresh only when the roster has no workspace-rooted load yet (the boot
  // refresh may have used a wrong cwd before a session was live). Tools and the
  // remote RPC call this so the current session's workspace is always used.
  async function ensureRoster(cwd?: string): Promise<void> {
    const root = resolveWorkspaceRoot(cwd)
    if (state.workspaceRoot === null || (root && root !== state.workspaceRoot)) {
      await refreshRoster(root)
    } else if (activeRefreshPromise) {
      await activeRefreshPromise
    }
  }

  function syncCommands(): void {
    for (const dispose of commandDisposers) { try { dispose() } catch {} }
    commandDisposers = []
    for (const command of state.commands) {
      try {
        commandDisposers.push(ctx.commands.register({
          name: command.id,
          description: command.description || `Workspace command ${command.id}`,
          input: command.argumentHint ? { hint: command.argumentHint } : undefined,
          handler: async () => ({ kind: 'success', text: command.body || `(${command.id} has no action steps)` }),
        }))
      } catch (error: unknown) {
        state.errors.push(`command ${command.id}: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
  }

  function scheduleRetry(): void { // FM1: keep retrying while the roster is empty
    if (state.agents.length > 0 && state.commands.length > 0) return
    if (refreshTimer !== null) return
    refreshTimer = setTimeout(() => { refreshTimer = null; void refreshRoster().catch(() => {}) }, 5000)
  }

  // ---- team context (v0.7.0) ----
  // One team per agent (division). A summoned agent must know the team it was
  // called FROM, its teammates (slug/name/description/usecase), and the OTHER
  // teams it may call cross-team. Teammates are full; other teams are lean
  // (division -> slug/name list) so the packet does not blow the agent's context.
  function teammatesOf(agent: AgentEntry): AgentEntry[] {
    const div = agent.division ?? 'Other'
    return state.agents.filter((a) => (a.division ?? 'Other') === div && a.slug !== agent.slug)
  }
  function otherTeamsOf(agent: AgentEntry): Record<string, Array<{ slug: string; name: string }>> {
    const div = agent.division ?? 'Other'
    const map: Record<string, Array<{ slug: string; name: string }>> = {}
    for (const a of state.agents) {
      if ((a.division ?? 'Other') === div) continue
      ;(map[a.division ?? 'Other'] ??= []).push({ slug: a.slug, name: a.name })
    }
    return map
  }
  function teammateLines(list: AgentEntry[]): string {
    if (!list.length) return '(no other agents in this team)'
    return list.map((a) => `- ${a.emoji} ${a.name} (slug: ${a.slug})\n  description: ${a.description || '(none)'}\n  usecase: ${a.usecase || '(none)'}`).join('\n')
  }
  function otherTeamLines(map: Record<string, Array<{ slug: string; name: string }>>): string {
    const entries = Object.entries(map)
    if (!entries.length) return '(no other teams)'
    return entries.map(([div, members]) => `- ${div}: ${members.map((m) => `${m.name} (${m.slug})`).join(', ')}`).join('\n')
  }
  /** v0.8.3: escape `{` before `{` to prevent template injection in persona (same as reference plugin). */
  function sanitize(text: string): string {
    return text.replace(/\{(?=\{)/g, '{\u200B')
  }
  function delegationPacket(agent: AgentEntry, task: string): string {
    const own = agent.division ?? 'Other'
    return [
      'You are being delegated work. Follow your own instructions below.',
      '',
      '<agent-instructions>',
      agent.body,
      '</agent-instructions>',
      '',
      `=== YOUR TEAM: ${own} ===`,
      `You are being called from the "${own}" team.`,
      '',
      '=== YOUR TEAMMATES (same team as you — you may call them directly) ===',
      teammateLines(teammatesOf(agent)),
      '',
      '=== OTHER TEAMS (you may call these agents cross-team when needed) ===',
      otherTeamLines(otherTeamsOf(agent)),
      '',
      '=== AVAILABLE DELEGATION TOOLS ===',
      'list_experts(division?) - list available experts (optionally by team). describe_expert(slug) - see an expert description + use case. summon_expert(expert, task) - summon one expert by slug (works across teams). get_team(agentSlug) - see a team, its teammates, and the other teams. Use these to find and call the right agent, including from other teams.',
      '',
      '=== YOUR TASK ===',
      task,
    ].join('\n')
  }
  function agentBySlug(slug: unknown): AgentEntry | undefined {
    const needle = String(slug ?? '').toLowerCase()
    return state.agents.find((a) => a.slug.toLowerCase() === needle)
  }
  function commandById(id: unknown): CommandEntry | undefined {
    const needle = String(id ?? '').toLowerCase()
    return state.commands.find((c) => c.id.toLowerCase() === needle)
  }

  // ---- clean helpers & recursion shield (v0.9.0) ----
  function expandMentions(text: string): string {
    return text
  }

  function routeSelected(text: string): string {
    return text
  }

  function isSubagent(agent: any): boolean {
    return agent?.session?.header?.parentSession !== undefined
  }

  function requireParent(exec: any): void {
    const agent = exec?.agent ?? exec
    if (isSubagent(agent)) {
      throw new Error('subagents cannot summon other experts or delegate work')
    }
  }

  // Deny list: prevent the child from summoning other experts / listing the roster,
  // which would loop or leak the roster into tool-calling context (per reference).
  // Only include tools that are actually registered by this plugin, otherwise
  // DSH's tools.restrict() will throw "names unknown global tools".
  const DELEGATION_TOOL_DENY = [
    'summon_expert',
    'summon_experts',
    'list_experts',
    'describe_expert',
    'get_team',
  ]

  function pickContinuableProvider(): string | undefined {
    if (!ctx.subagents) return undefined
    const list = ctx.subagents.list() || []
    const capable = (name: string) => Boolean(ctx.subagents!.getProvider?.(name)?.prepareContinuable)
    for (const preferred of ['spawn', 'fork']) if (list.includes(preferred) && capable(preferred)) return preferred
    for (const name of list) if (capable(name)) return name
    return undefined
  }

  function pickProvider(): string | undefined {
    if (!ctx.subagents) return undefined
    const list = ctx.subagents.list() || []
    for (const preferred of ['spawn', 'fork', 'acp']) if (list.includes(preferred)) return preferred
    return list[0]
  }

  function outputText(output: any): string {
    return (output ?? []).filter((b: any) => b && b.type === 'text').map((b: any) => b.text).join('\n').slice(0, 4000)
  }

  function buildAgentPersona(agent: AgentEntry): string {
    const own = agent.division ?? 'Other'
    const teammates = teammateLines(teammatesOf(agent))
    const otherTeams = otherTeamLines(otherTeamsOf(agent))
    return [
      sanitize(agent.body),
      '',
      `=== YOUR TEAM: ${own} ===`,
      `You are being called from the "${own}" team.`,
      '',
      '=== YOUR TEAMMATES (same team as you — you may call them directly) ===',
      teammates,
      '',
      '=== OTHER TEAMS (you may call these agents cross-team when needed) ===',
      otherTeams,
    ].join('\n')
  }

  async function summonOne(agent: AgentEntry, task: string, exec: any): Promise<{ expert: string; answer: string }> {
    const cleanTask = String(task ?? '').slice(0, 2000)
    const persona = buildAgentPersona(agent)

    // Try continuable first (durable, chat-able, side-panel visible).
    const continuableProvider = pickContinuableProvider()
    if (continuableProvider) {
      try {
        const providerObj = ctx.subagents?.getProvider?.(continuableProvider)
        const hasPersona = Boolean(providerObj?.capabilities?.persona)
        await ctx.subagents!.startContinuable({
          provider: continuableProvider,
          label: `expert:${agent.slug}`,
          request: {
            prompt: [{ type: 'text', text: cleanTask }],
            ...(hasPersona ? { persona } : {}),
            parent: exec.agent,
            toolFilter: { deny: DELEGATION_TOOL_DENY },
          },
          signal: exec.signal,
        })
        return {
          expert: agent.name,
          answer: `${agent.emoji} ${agent.name} has been spawned as a chat-able subagent. You can continue the conversation with them directly in the side panel.`,
        }
      } catch {
        // Continuable failed — fall through to one-shot.
      }
    }

    // Fallback: one-shot blocking call
    const provider = pickProvider()
    if (!provider) throw new Error('no subagent provider available')
    const run = await ctx.subagents!.start(provider, {
      label: `expert:${agent.slug}`,
      prompt: [{ type: 'text', text: cleanTask }],
      persona,
      parent: exec.agent,
      signal: exec.signal,
      toolFilter: { deny: DELEGATION_TOOL_DENY },
    })
    let result: any
    try { result = await run.result } finally { try { await run.dispose() } catch {} }
    return { expert: agent.name, answer: outputText(result.output) || '(the expert produced no output)' }
  }

  async function mapPool<T, R>(items: T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
    const results: R[] = new Array(items.length)
    let index = 0
    async function worker() {
      while (index < items.length) {
        const i = index++
        results[i] = await fn(items[i])
      }
    }
    const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker())
    await Promise.all(workers)
    return results
  }

  // ---- model tools ----
  // exec.agent.session.header.cwd is the caller's session workspace; the roster
  // must be refreshed against it (mirrors the model-facing fs tools).
  function execSessionCwd(exec: any): string | undefined {
    return exec?.agent?.session?.header?.cwd ?? exec?.agent?.session?.cwd
  }
  function buildTools(): [unknown, unknown, unknown, unknown, unknown] {
    const listExperts = defineTool({
      name: 'list_experts',
      description: 'List the expert agents available in this workspace roster (from .dsh/agents), grouped by team division. Use before summoning.',
      parameters: {
        division: { type: 'string', description: 'Optional case-insensitive filter on slug, name, description, or division (team).' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render(args: unknown, value: any) {
          const lines = (value.agents ?? []).map((a: AgentEntry) => `${a.emoji} ${a.name} (slug: ${a.slug})${a.division ? ' [' + a.division + ']' : ''}${a.description ? ' - ' + a.description : ''}`)
          return [{ type: 'text', text: `${(value.agents ?? []).length} expert(s) available:\n${lines.join('\n')}` }]
        },
      },
      async execute(args: { division?: string }, exec: any) {
        await ensureRoster(execSessionCwd(exec))
        const needle = args && args.division ? String(args.division).toLowerCase() : null
        const agents = state.agents
          .filter((a) => !needle || a.slug.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle) || (a.description ?? '').toLowerCase().includes(needle) || (a.division ?? '').toLowerCase().includes(needle))
          .map((a) => ({ slug: a.slug, name: a.name, emoji: a.emoji, description: a.description, usecase: a.usecase, division: a.division ?? 'Other' }))
        return { agents, total: agents.length, ready: state.ready }
      },
    })
    const describeExpert = defineTool({
      name: 'describe_expert',
      description: "Reveal one expert agent's description and use case so you (or the caller) understand what the expert is about before deciding to summon it. Use list_experts to find the slug first.",
      parameters: {
        slug: { type: 'string', required: true, description: 'Expert slug (e.g. "accounting-manager"); see list_experts.' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render(args: unknown, value: any) {
          if (value.error) return [{ type: 'text', text: `describe_expert failed: ${value.error}` }]
          return [{ type: 'text', text: `${value.emoji} ${value.name} (slug: ${value.slug})${value.division ? ' [' + value.division + ']' : ''}\n\ndescription: ${value.description || '(none)'}\nusecase: ${value.usecase || '(none)'}` }]
        },
      },
      async execute(args: { slug: string }, exec: any) {
        await ensureRoster(execSessionCwd(exec))
        const agent = agentBySlug(args.slug)
        if (!agent) return { error: `unknown expert "${args.slug}"; call list_experts first`, slug: null, name: null, emoji: null, division: null, description: null, usecase: null }
        return { error: null, slug: agent.slug, name: agent.name, emoji: agent.emoji, division: agent.division ?? 'Other', description: agent.description, usecase: agent.usecase }
      },
    })
    const getTeam = defineTool({
      name: 'get_team',
      description: "Reveal the team context for an agent: the team it belongs to, its teammates (slug/name/description/usecase), and the other teams whose agents you may call cross-team. Use to understand who you're working with before delegating.",
      parameters: {
        agentSlug: { type: 'string', required: true, description: 'Agent slug (e.g. "accounting-manager"); see list_experts.' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render(args: unknown, value: any) {
          if (value.error) return [{ type: 'text', text: `get_team failed: ${value.error}` }]
          const lines: string[] = [`Team: ${value.team || 'Other'}`, '', 'Your teammates:']
          for (const t of value.teammates ?? []) lines.push(`- ${t.name} (${t.slug}): ${t.description || ''}${t.usecase ? ' — ' + t.usecase : ''}`)
          lines.push('', 'Other teams:')
          for (const o of value.otherTeams ?? []) lines.push(`- ${o.team}: ${o.members.map((m: any) => `${m.name} (${m.slug})`).join(', ')}`)
          return [{ type: 'text', text: lines.join('\n') }]
        },
      },
      async execute(args: { agentSlug: string }, exec: any) {
        await ensureRoster(execSessionCwd(exec))
        const agent = agentBySlug(args.agentSlug)
        if (!agent) return { error: `unknown expert "${args.agentSlug}"; call list_experts first`, team: null, teammates: [], otherTeams: [] }
        return {
          error: null,
          team: agent.division ?? 'Other',
          teammates: teammatesOf(agent).map((a) => ({ slug: a.slug, name: a.name, emoji: a.emoji, description: a.description, usecase: a.usecase })),
          otherTeams: Object.entries(otherTeamsOf(agent)).map(([team, members]) => ({ team, members })),
        }
      },
    })
    const summonExpert = defineTool({
      name: 'summon_expert',
      description: 'Summon one expert agent as a real subagent. When a continuable provider is available, the expert is spawned as a durable chat-able child (visible in the side panel for follow-up). Otherwise, a one-shot blocking call returns the expert\'s reply directly. If the user already named this expert, call this immediately. Do not read the project or do the analysis yourself. Call list_experts first only if you do not know the expert name.',
      parameters: {
        expert: { type: 'string', required: true, description: 'Expert slug (e.g. "accounting-manager"); see list_experts.' },
        task: { type: 'string', required: true, description: 'The concise task, goal, and file paths (max 2000 chars).' },
      },
      output: {
        schema: { type: 'object', additionalProperties: false, properties: { expert: { type: 'string', required: true }, answer: { type: 'string', required: true } } },
        render(args: unknown, value: any) {
          if (value.error) return [{ type: 'text', text: `summon_expert failed: ${value.error}` }]
          return [{ type: 'text', text: value.answer as string }]
        },
      },
      async execute(args: { expert: string; task: string }, exec: any) {
        try {
          requireParent(exec)
          await ensureRoster(execSessionCwd(exec))
          const agent = agentBySlug(args.expert) || state.agents.find((a) => a.name.toLowerCase() === String(args.expert).toLowerCase())
          if (!agent) return { expert: args.expert, answer: `unknown expert "${args.expert}"; call list_experts first` }
          return await summonOne(agent, String(args.task), exec)
        } catch (error: unknown) {
          return { expert: args.expert ?? '?', answer: `summon_expert failed: ${error instanceof Error ? error.message : String(error)}` }
        }
      },
    })
    const summonExperts = defineTool({
      name: 'summon_experts',
      description: 'Summon multiple domain experts from .dsh/agents/ in parallel (max 8 experts, concurrency 4). If the user already named these experts, call this immediately. Do not read the project or do the analysis yourself. Partial results are returned if some fail.',
      parameters: {
        experts: {
          type: 'array',
          required: true,
          description: 'Array of expert summon requests with expert slug/name and individual tasks.',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              expert: { type: 'string', required: true, description: 'Expert slug or name' },
              task: { type: 'string', required: true, description: 'The concise task, goal, and file paths (max 2000 chars).' },
            },
          },
        },
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: true,
        },
        render(args: unknown, value: any) {
          return [{ type: 'text', text: (value.results || []).map((r: any) => `### ${r.expert}\n${r.answer || r.error}`).join('\n\n') }]
        },
      },
      async execute(args: { experts: Array<{ expert: string; task: string }> }, exec: any) {
        try {
          requireParent(exec)
          await ensureRoster(execSessionCwd(exec))
          const pool = (args.experts || []).slice(0, 8)
          const results = await mapPool(pool, 4, async (item) => {
            try {
              const agent = agentBySlug(item.expert) || state.agents.find((a) => a.name.toLowerCase() === item.expert.toLowerCase())
              if (!agent) throw new Error(`unknown expert "${item.expert}"; call list_experts first`)
              const res = await summonOne(agent, String(item.task), exec)
              return { expert: item.expert, ok: true, answer: res.answer, error: '' }
            } catch (err: any) {
              return { expert: item.expert, ok: false, answer: '', error: err instanceof Error ? err.message : String(err) }
            }
          })
          return { results }
        } catch (error: unknown) {
          return { results: [{ expert: '?', ok: false, answer: '', error: error instanceof Error ? error.message : String(error) }] }
        }
      },
    })
    return [listExperts, describeExpert, getTeam, summonExpert, summonExperts]
  }

  // ---- effect wiring: tools + systemPrompt + settings + teardown in one effect ----
  function install(target: HostContext): void {
    target.effect(() => {
      const disposers: Array<() => void> = []
      try {
        const [listExperts, describeExpert, getTeam, summonExpert, summonExperts] = buildTools()
        disposers.push(target.tools.register(listExperts))
        disposers.push(target.tools.register(describeExpert))
        disposers.push(target.tools.register(getTeam))
        disposers.push(target.tools.register(summonExpert))
        disposers.push(target.tools.register(summonExperts))
      } catch (error: unknown) {
        state.errors.push('tool registration: ' + (error instanceof Error ? error.message : String(error)))
      }
      // Register dynamic system prompt section (order: 117) with recursion shield
      try {
        if (target.systemPrompt && typeof target.systemPrompt.section === 'function') {
          disposers.push(target.systemPrompt.section({
            name: 'custom:experts',
            order: 117,
            text: (context: any) => {
              // 1. RECURSION SHIELD:
              // Child subagents have parentSession defined in header.
              // Return empty string so children NEVER get orchestrator instructions.
              if (context?.agent?.session?.header?.parentSession !== undefined) {
                return ''
              }

              // 2. Active Roster Summary
              const enabledAgents = state.agents
              if (enabledAgents.length === 0) {
                return ''
              }

              const agentList = enabledAgents
                .map((a) => `- ${a.emoji || '🤖'} ${a.name} (@${a.slug}): ${a.description || a.usecase || 'Expert'}`)
                .join('\n')

              // 3. Clear Orchestration Rules
              return `## Custom Expert Mode (.dsh/agents)
The parent session has a roster of specialized domain experts loaded from the local workspace (\`.dsh/agents/\`):
${agentList}

### Delegation Directives:
1. When the user message mentions or names any expert (by @slug or name), call summon_expert or summon_experts immediately.
2. Summarize that message into the specific user goal, constraints, and file paths; do not pass the raw text when it is long.
3. Do not read the project or do the analysis yourself. Experts read the files and produce the analysis; the parent only synthesizes their results.
4. Call list_experts only if the user did not name an expert.
5. Pass only a short brief: user goal, constraints, and file paths (max 2000 characters). Do not paste source, CSS, HTML, or quoted code into tool arguments.`
            },
          }))
        }
      } catch (error: unknown) {
        state.errors.push('systemPrompt register: ' + (error instanceof Error ? error.message : String(error)))
      }
      // Register the settings namespace (persists across restart). Division is
      // re-resolved on any team change (applies:'live') so the picker reflects it.
      try {
        if (target.settings && typeof target.settings.register === 'function') {
          teamsScope = target.settings.register(SETTINGS_NAMESPACE, teamsSchema, { applies: 'live' }) as SettingsScopeLike
          const watchDispose = teamsScope.watch(() => { void refreshRoster().catch(() => {}) })
          disposers.push(watchDispose)
        } else {
          state.errors.push('settings service unavailable; agents group under Other')
        }
      } catch (error: unknown) {
        state.errors.push('settings register: ' + (error instanceof Error ? error.message : String(error)))
      }
      return () => {
        for (const dispose of commandDisposers) { try { dispose() } catch {} }
        commandDisposers = []
        for (const dispose of disposers) { try { dispose() } catch {} }
        if (refreshTimer !== null) { clearTimeout(refreshTimer); refreshTimer = null }
        for (const unregister of registeredPresetDisposers.values()) {
          try { void unregister() } catch {}
        }
        registeredPresetDisposers.clear()
      }
    }, 'dsh-custom-agents: tools+commands+settings+systemPrompt')
  }

  // ---- RPC handlers (positional args matching remote-contract descriptors) ----
  function rpcGetState(): Record<string, any> {
    return {
      selected: state.selected,
      agents: state.agents.map((a) => ({ slug: a.slug, name: a.name, emoji: a.emoji, description: a.description, usecase: a.usecase, division: a.division })),
      commands: state.commands.map((c) => ({ id: c.id, description: c.description, argumentHint: c.argumentHint })),
      ready: state.ready,
      workspaceRoot: state.workspaceRoot,
      errorCount: state.errors.length,
    }
  }

  // ---- v0.7.0 export/import ----
  // Bare array [{id,name,agents:[slug]}]. Validate BEFORE applying — reject the
  // WHOLE import on any malformed entry or duplicate id. Slugs are retained as-is
  // (inert when agent file is absent, dynamically re-joining when present).
  function validateTeamsImport(teams: unknown): { ok: boolean; error?: string; value?: TeamConfig[] } {
    if (!Array.isArray(teams)) return { ok: false, error: 'expected an array of teams' }
    const seen = new Set<string>()
    const out: TeamConfig[] = []
    for (const entry of teams) {
      if (!entry || typeof entry !== 'object') return { ok: false, error: 'each team must be an object { id, name, agents }' }
      const id = String((entry as any).id ?? '').trim()
      const name = String((entry as any).name ?? '').trim()
      const agentsRaw = (entry as any).agents
      if (!id) return { ok: false, error: 'team has no id' }
      if (!name) return { ok: false, error: `team "${id}" has no name` }
      if (seen.has(id)) return { ok: false, error: `duplicate team id "${id}"` }
      seen.add(id)
      if (agentsRaw === undefined || agentsRaw === null) { out.push({ id, name, agents: [] }); continue }
      if (!Array.isArray(agentsRaw) || !agentsRaw.every((s) => typeof s === 'string')) {
        return { ok: false, error: `team "${id}" agents must be an array of string slugs` }
      }
      const cleanSlugs: string[] = []
      for (const slug of agentsRaw) {
        const s = String(slug ?? '').trim()
        if (s && !cleanSlugs.includes(s)) cleanSlugs.push(s)
      }
      out.push({ id, name, agents: cleanSlugs })
    }
    return { ok: true, value: out }
  }

  return {
    state,
    refreshRoster,
    handleRefreshError(error: unknown): void {
      state.errors.push('initial refresh: ' + (error instanceof Error ? error.message : String(error)))
      state.ready = true
      scheduleRetry()
    },
    install,
    bindAgentPresets(service: AgentPresetsServiceLike): void {
      liveAgentPresetsService = service
      void restoreDiskPresetsToRegistry(state.workspaceRoot ?? undefined).catch(() => {})
    },
    expandMentions,
    routeSelected,
    delegationPacketForTest: delegationPacket,
    getState: rpcGetState,
    select(slug: string | null): unknown {
      const agent = slug ? agentBySlug(slug) : undefined
      const selectedSlug = agent ? agent.slug : null
      state.selected = selectedSlug
      persistSelected(selectedSlug) // v0.7.6: persist per-workspace across sessions
      return { ok: true, ...rpcGetState() }
    },
    async refresh(cwd?: string): Promise<unknown> { await refreshRoster(cwd); return rpcGetState() },
    async ensureRoster(cwd?: string): Promise<void> { return ensureRoster(cwd) },
    getCommandBody(id: string): unknown {
      const command = commandById(id)
      return { id: id ?? null, body: command ? command.body : null }
    },
    getTeams(): TeamConfig[] {
      return readRosterSettings().teams
    },
    async setTeams(teams: TeamConfig[]): Promise<unknown> {
      const clean = Array.isArray(teams) ? teams : []
      const current = readRosterSettings()
      current.teams = clean
      persistSettings(current)
      await refreshRoster().catch(() => {})
      return { ok: true, teams: clean, ...rpcGetState() }
    },
    getTeamsExport(): TeamConfig[] {
      return readRosterSettings().teams
    },
    async setTeamsImport(teams: unknown): Promise<unknown> {
      // Throw on validation failure so the RPC transport reports {ok:false} and
      // the client call() surfaces the message; on success return the new state.
      const check = validateTeamsImport(teams)
      if (!check.ok) throw new Error(check.error)
      const clean = check.value as TeamConfig[]
      const current = readRosterSettings()
      current.teams = clean
      persistSettings(current)
      await refreshRoster().catch(() => {})
      return { ok: true, teams: clean, ...rpcGetState() }
    },
    async syncPresets(options?: unknown): Promise<SyncPresetsResult> {
      const opts = (options && typeof options === 'object') ? (options as { overwrite?: boolean; slugs?: string[] }) : {}
      const root = state.workspaceRoot ?? resolveWorkspaceRoot()
      await ensureRoster(root)

      const targetSlugs = Array.isArray(opts.slugs) && opts.slugs.length > 0 ? opts.slugs : undefined
      const targetAgents = targetSlugs
        ? state.agents.filter((a) => a && targetSlugs.includes(a.slug))
        : state.agents

      const diskResult = await syncAllPresets({
        agents: targetAgents,
        workspaceRoot: root,
        overwrite: opts.overwrite ?? false,
        slugs: targetSlugs,
      })

      let liveRegistered = 0
      const service = resolveAgentPresetsService()
      if (service) {
        ensureLazyPresetActivation(service)
        for (let i = 0; i < targetAgents.length; i++) {
          const agent = targetAgents[i]
          const slug = agent.slug
          if (!slug) continue
          const already = registeredPresetDisposers.has(slug) || (service.definitions?.has(slug) ?? false)
          if (already && !opts.overwrite) continue

          // Evict old definition immediately if overwriting
          if (registeredPresetDisposers.has(slug)) {
            const disposer = registeredPresetDisposers.get(slug)
            registeredPresetDisposers.delete(slug)
            if (typeof disposer === 'function') {
              try {
                disposer().catch(() => {})
              } catch {}
            }
          }
          if (service.definitions?.has(slug)) {
            try {
              const rec = service.definitions.get(slug)
              service.definitions.delete(slug)
              if (rec?.generation) {
                rec.generation.retired = true
                ;(service as any).collect?.(rec.generation)?.catch?.(() => {})
              }
            } catch {}
          }

          try {
            registerLazyPreset(service, agent, 100 + i)
            liveRegistered++
          } catch (regErr: unknown) {
            state.errors.push(`preset register ${slug}: ${regErr instanceof Error ? regErr.message : String(regErr)}`)
          }
        }
      }

      const liveMsg = liveRegistered > 0 ? ` (${liveRegistered} registered live in DSH Mode Selector)` : ''
      return {
        ...diskResult,
        message: diskResult.message + liveMsg,
      }
    },
    async listPresets(): Promise<PresetInfo[]> {
      const root = state.workspaceRoot ?? resolveWorkspaceRoot()
      return listAllPresets(root)
    },
    async deletePreset(slug: string): Promise<DeletePresetResult> {
      const root = state.workspaceRoot ?? resolveWorkspaceRoot()
      const targetSlug = String(slug ?? '')
      const service = resolveAgentPresetsService()

      // 1. Synchronously evict from service.definitions FIRST so DSH drops it immediately
      if (service?.definitions?.has(targetSlug)) {
        try {
          const rec = service.definitions.get(targetSlug)
          service.definitions.delete(targetSlug)
          if (rec?.generation) {
            rec.generation.retired = true
            const collectPromise = (service as any).collect?.(rec.generation)
            if (collectPromise && typeof collectPromise.then === 'function') {
              Promise.race([
                collectPromise,
                new Promise((resolve) => setTimeout(resolve, 250)),
              ]).catch(() => {})
            }
          }
        } catch {}
      }

      // 2. Invoke disposer if tracked, with non-blocking bounded timeout
      if (registeredPresetDisposers.has(targetSlug)) {
        const disposer = registeredPresetDisposers.get(targetSlug)
        registeredPresetDisposers.delete(targetSlug)
        if (typeof disposer === 'function') {
          try {
            await Promise.race([
              disposer(),
              new Promise((resolve) => setTimeout(resolve, 250)),
            ]).catch(() => {})
          } catch {}
        }
      }

      // 3. Delete from disk
      return deleteAgentPreset(targetSlug, root)
    },
    async deletePresets(slugs: string[]): Promise<BulkDeletePresetResult> {
      const root = state.workspaceRoot ?? resolveWorkspaceRoot()
      const targetSlugs = Array.isArray(slugs) ? slugs.map((s) => String(s ?? '')).filter(Boolean) : []
      if (targetSlugs.length === 0) {
        return { ok: true, deletedCount: 0, slugs: [], message: 'No presets specified for deletion', errors: [] }
      }

      const service = resolveAgentPresetsService()

      // 1. Instant synchronous eviction from service.definitions for all targets
      for (const slug of targetSlugs) {
        if (service?.definitions?.has(slug)) {
          try {
            const rec = service.definitions.get(slug)
            service.definitions.delete(slug)
            if (rec?.generation) {
              rec.generation.retired = true
              const collectPromise = (service as any).collect?.(rec.generation)
              if (collectPromise && typeof collectPromise.then === 'function') {
                Promise.race([
                  collectPromise,
                  new Promise((resolve) => setTimeout(resolve, 250)),
                ]).catch(() => {})
              }
            }
          } catch {}
        }

        if (registeredPresetDisposers.has(slug)) {
          const disposer = registeredPresetDisposers.get(slug)
          registeredPresetDisposers.delete(slug)
          if (typeof disposer === 'function') {
            try {
              Promise.race([
                disposer(),
                new Promise((resolve) => setTimeout(resolve, 250)),
              ]).catch(() => {})
            } catch {}
          }
        }
      }

      // 2. Bulk disk deletion
      return deleteAgentPresets(targetSlugs, root)
    },
  }
}
