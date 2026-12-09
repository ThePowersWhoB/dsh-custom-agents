import Schema from "@deepseek-ai/schemastery";
//#region src/roster-store.d.ts
interface AgentEntry {
  slug: string;
  name: string;
  emoji: string;
  description: string;
  usecase: string;
  body: string;
  division?: string;
}
//#endregion
//#region src/preset-generator.d.mts
interface PresetInfo {
  slug: string;
  name: string;
  description: string;
  locations: ('workspace' | 'global')[];
}
interface SyncPresetsOptions {
  agents: AgentEntry[];
  workspaceRoot?: string | null;
  overwrite?: boolean;
  slugs?: string[];
}
interface SyncPresetsResult {
  ok: boolean;
  created: number;
  skipped: number;
  total: number;
  message: string;
  errors: string[];
}
interface DeletePresetResult {
  ok: boolean;
  deleted: string[];
  message: string;
  errors: string[];
}
interface BulkDeletePresetResult {
  ok: boolean;
  deletedCount: number;
  slugs: string[];
  message: string;
  errors: string[];
}
declare function buildPresetYaml(agent: {
  name: string;
  emoji?: string;
  description?: string;
}): string;
declare function buildAgentCordisYaml(agent: {
  slug: string;
  body: string;
}): string;
declare function buildSkillMarkdown(agent: {
  slug: string;
  name: string;
  description?: string;
  usecase?: string;
}): string;
declare function buildPresetPlugins(agent: {
  body: string;
}): any[];
declare function buildPresetDefinition(agent: {
  slug: string;
  name: string;
  emoji?: string;
  description?: string;
  usecase?: string;
  body: string;
}, order?: number): {
  id: string;
  name: string;
  description: string;
  order: number;
  plugins: any[];
};
declare function stripFrontmatter(text: string): string;
declare function syncAllPresets(options: SyncPresetsOptions): Promise<SyncPresetsResult>;
declare function listAllPresets(workspaceRoot?: string | null): Promise<PresetInfo[]>;
declare function deleteAgentPreset(slug: string, workspaceRoot?: string | null): Promise<DeletePresetResult>;
declare function deleteAgentPresets(slugs: string[], workspaceRoot?: string | null): Promise<BulkDeletePresetResult>;
//#endregion
export { BulkDeletePresetResult, DeletePresetResult, PresetInfo, SyncPresetsOptions, SyncPresetsResult, buildAgentCordisYaml, buildPresetDefinition, buildPresetPlugins, buildPresetYaml, buildSkillMarkdown, deleteAgentPreset, deleteAgentPresets, listAllPresets, stripFrontmatter, syncAllPresets };