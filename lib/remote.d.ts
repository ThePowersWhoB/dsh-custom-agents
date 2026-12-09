import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { Context } from "@deepseek-ai/cordis";
//#region src/remote.d.ts
declare class AgentRosterRemote extends TypertRemoteService {
  constructor(ctx: Context);
  private registerEagerDescriptors;
  private store;
  getState(cwd?: string): Promise<unknown>;
  select(slug: string): Promise<unknown>;
  refresh(cwd?: string): Promise<unknown>;
  getCommandBody(id: string): Promise<unknown>;
  getTeams(): Promise<unknown>;
  setTeams(teams: Array<{
    id: string;
    name: string;
    agents: string[];
  }>): Promise<unknown>;
  getTeamsExport(): Promise<unknown>;
  setTeamsImport(teams: unknown): Promise<unknown>;
  syncPresets(options?: unknown): Promise<unknown>;
  listPresets(): Promise<unknown>;
  deletePreset(slug: string): Promise<unknown>;
  deletePresets(slugs: string[]): Promise<unknown>;
}
//#endregion
export { AgentRosterRemote as default };