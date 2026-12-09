// agentRoster Remote service — constructed by cordis composition via the
// top-level patch row (id: dsh-custom-agents-remote, name: dsh-custom-agents/remote).
// Precedent: dsh-agency-agents src/remote.ts. Namespace access happens through
// ctx.reflect.get("remote.agentRoster") on the client AFTER $mount.
import type { Context } from '@deepseek-ai/cordis'
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { RPC_METHODS, TYPERT } from './remote-contract.js'
import { ROSTER_SERVICE, type RosterStore } from './roster-store.js'

const REMOTE_METHODS_DESCRIPTOR = '@deepseek-ai/dsh-typert-protocol/remote-methods'

interface TypertRegistryLike {
  register(contribution: unknown): unknown
}

export default class AgentRosterRemote extends TypertRemoteService {
  constructor(ctx: Context) {
    super(ctx, 'agentRoster')
    this.registerEagerDescriptors(ctx)
  }

  // Eager strict-descriptor registration through a NON-BLOCKING reflective
  // probe. The gateway prefers the typert registry over its SRC-marker scan
  // and that scan cache can miss late-constructed external plugin services.
  // Hard static service dependencies on 'typert' are FORBIDDEN here: a service
  // absent from a minimal profile composition makes cordis wait forever
  // (observed as a silent boot hang). ctx.reflect.get is synchronous and
  // returns undefined when the registry is not (yet) provided; strict=false
  // also accepts an instance that is not fully active yet.
  private registerEagerDescriptors(ctx: Context): void {
    try {
      const reader = (ctx as unknown as { reflect: { get(key: string, strict?: boolean): unknown } }).reflect
      const typert = reader.get('typert', false) as TypertRegistryLike | undefined
      if (typert && typeof typert.register === 'function') typert.register(TYPERT)
    } catch {
      // The versioned prototype marker below still claims our endpoints.
    }
  }

  private store(): RosterStore {
    const store = this.ctx.get(ROSTER_SERVICE) as RosterStore | undefined
    if (store === undefined || store === null) {
      throw new Error('dsh-custom-agents: roster store is not mounted yet (plugin service has not applied)')
    }
    return store
  }

  async getState(cwd?: string): Promise<unknown> {
    // The popup calls this over RPC; make sure the roster is loaded against the
    // session workspace (not the server launch dir) before returning. The
    // client passes its session workspace cwd (the RPC path has no exec
    // context, so the host cannot discover it via exec.agent.session).
    await this.store().ensureRoster(cwd)
    return this.store().getState()
  }
  async select(slug: string): Promise<unknown> { return this.store().select(slug ?? null) }
  async refresh(cwd?: string): Promise<unknown> {
    await this.store().ensureRoster(cwd)
    return this.store().getState()
  }
  async getCommandBody(id: string): Promise<unknown> { return this.store().getCommandBody(String(id)) }
  async getTeams(): Promise<unknown> { return this.store().getTeams() }
  async setTeams(teams: Array<{ id: string; name: string; agents: string[] }>): Promise<unknown> { return this.store().setTeams(teams) }
  async getTeamsExport(): Promise<unknown> { return this.store().getTeamsExport() }
  async setTeamsImport(teams: unknown): Promise<unknown> { return this.store().setTeamsImport(teams) }
  async syncPresets(options?: unknown): Promise<unknown> { return this.store().syncPresets(options) }
  async listPresets(): Promise<unknown> { return this.store().listPresets() }
  async deletePreset(slug: string): Promise<unknown> { return this.store().deletePreset(slug) }
  async deletePresets(slugs: string[]): Promise<unknown> { return this.store().deletePresets(slugs) }
}

{
  // Versioned prototype descriptor — the gateway SRC fallback reads this marker
  // (equivalent of @Remote decorators on every method).
  const proto = AgentRosterRemote.prototype as unknown as Record<string, unknown>
  Object.defineProperty(proto, REMOTE_METHODS_DESCRIPTOR, {
    configurable: true,
    value: Object.freeze({
      version: 1,
      methods: Object.freeze(RPC_METHODS.map((method) => Object.freeze({ method, invocation: Object.freeze({ kind: 'direct' }) }))),
    }),
  })
}