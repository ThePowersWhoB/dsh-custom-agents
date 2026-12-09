// dsh-custom-agents — host plugin entry (Node half). PRD v0.3 §5.
// The agentRoster Remote lives in ./remote.ts (composition row
// dsh-custom-agents-remote); this apply() only creates the roster store,
// provides it under ROSTER_SERVICE, wires tools/commands/pre-step, and
// starts the first roster refresh.
import { createRosterStore, ROSTER_SERVICE, type HostContext } from './roster-store.js'

export const name = 'dsh-custom-agents'
export const inject = ['fs', 'subagents', 'commands', 'tools', 'settings', 'systemPrompt']

export function apply(rawCtx: unknown): void {
  const ctx = rawCtx as HostContext
  const store = createRosterStore(ctx)
  ctx.reflect.provide(ROSTER_SERVICE, store)
  store.install(ctx)

  try {
    const initialPresets = typeof ctx.reflect?.get === 'function'
      ? (ctx.reflect.get('agentPresets') as any)
      : undefined
    if (initialPresets) {
      store.bindAgentPresets(initialPresets)
    }
  } catch {}

  if (typeof (ctx as any).inject === 'function') {
    ;(ctx as any).inject(['agentPresets'], (scoped: any) => {
      try {
        if (scoped?.agentPresets) store.bindAgentPresets(scoped.agentPresets)
      } catch {}
    })
  }
  store.refreshRoster().catch((error: unknown) => store.handleRefreshError(error))
}