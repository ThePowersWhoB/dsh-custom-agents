import type { AgentEntry } from './roster-store.js'

export interface PresetInfo {
  slug: string
  name: string
  description: string
  locations: ('workspace' | 'global')[]
}

export interface SyncPresetsOptions {
  agents: AgentEntry[]
  workspaceRoot?: string | null
  overwrite?: boolean
  slugs?: string[]
}

export interface SyncPresetsResult {
  ok: boolean
  created: number
  skipped: number
  total: number
  message: string
  errors: string[]
}

export interface DeletePresetResult {
  ok: boolean
  deleted: string[]
  message: string
  errors: string[]
}

export interface BulkDeletePresetResult {
  ok: boolean
  deletedCount: number
  slugs: string[]
  message: string
  errors: string[]
}

export function buildPresetYaml(agent: { name: string; emoji?: string; description?: string }): string
export function buildAgentCordisYaml(agent: { slug: string; body: string }): string
export function buildSkillMarkdown(agent: { slug: string; name: string; description?: string; usecase?: string }): string
export function buildPresetPlugins(agent: { body: string }): any[]
export function buildPresetDefinition(agent: { slug: string; name: string; emoji?: string; description?: string; usecase?: string; body: string }, order?: number): {
  id: string
  name: string
  description: string
  order: number
  plugins: any[]
}
export function stripFrontmatter(text: string): string
export function syncAllPresets(options: SyncPresetsOptions): Promise<SyncPresetsResult>
export function listAllPresets(workspaceRoot?: string | null): Promise<PresetInfo[]>
export function deleteAgentPreset(slug: string, workspaceRoot?: string | null): Promise<DeletePresetResult>
export function deleteAgentPresets(slugs: string[], workspaceRoot?: string | null): Promise<BulkDeletePresetResult>
