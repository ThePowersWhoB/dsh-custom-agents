// Shared strict Remote contract for dsh-custom-agents — host and client sides.
// Precedent: dsh-agency-agents src/remote-contract.ts. Key requirements:
//  - descriptor id form `<pkg>#<ns>/<method>` (gateway canonical form),
//  - strict codecs must carry BOTH schema.parse (alpha.1 hosts) and create()
//    (alpha.2 hosts only accept create()).
// v0.3.0: group broadcast removed (user decision) — RPC surface is
// getState / select / refresh / getCommandBody.
// v0.4.1: getState/refresh now accept a `cwd` — the client passes its session
// workspace so the host can resolve .dsh/agents without reading the client-only
// sessions service (which throws 'cannot get property sessions without inject'
// on the RPC path, which has no exec context).
import type { InvocationDescriptor, InvocationParameterDescriptor, TypertCodec } from '@deepseek-ai/dsh-typert-protocol'

export interface TypertContribution {
  package: string
  face: string
  schemas: unknown[]
  model: { services: unknown[]; events: unknown[]; objects: unknown[] }
  invocations: readonly InvocationDescriptor[]
}

const PASSTHROUGH_SCHEMA = { parse: (value: unknown) => value }

function strictCodec(typeSymbol: string): TypertCodec {
  return { mode: 'strict', typeSymbol, create: () => PASSTHROUGH_SCHEMA, schema: PASSTHROUGH_SCHEMA } as TypertCodec
}

function jsonParameter(name: string): InvocationParameterDescriptor {
  return { name, wire: name, source: 'json', codec: strictCodec(name) }
}

export const RPC_METHODS = ['getState', 'select', 'refresh', 'getCommandBody', 'getTeams', 'setTeams', 'getTeamsExport', 'setTeamsImport', 'syncPresets', 'listPresets', 'deletePreset', 'deletePresets'] as const
export type RpcMethod = (typeof RPC_METHODS)[number]

function descriptor(method: string, parameters: InvocationParameterDescriptor[]): InvocationDescriptor {
  return {
    id: `dsh-custom-agents#agentRoster/${method}`,
    service: 'agentRoster',
    namespace: 'agentRoster',
    method,
    invocation: { kind: 'direct' },
    parameters,
    result: strictCodec('AgentRosterState'),
  }
}

/** Host and client share this one source — no contract drift between the two halves. */
export const AGENT_ROSTER_DESCRIPTORS: readonly InvocationDescriptor[] = [
  descriptor('getState', [jsonParameter('cwd')]),
  descriptor('select', [jsonParameter('slug')]),
  descriptor('refresh', [jsonParameter('cwd')]),
  descriptor('getCommandBody', [jsonParameter('id')]),
  descriptor('getTeams', []),
  descriptor('setTeams', [jsonParameter('teams')]),
  descriptor('getTeamsExport', []),
  descriptor('setTeamsImport', [jsonParameter('teams')]),
  descriptor('syncPresets', [jsonParameter('options')]),
  descriptor('listPresets', []),
  descriptor('deletePreset', [jsonParameter('slug')]),
  descriptor('deletePresets', [jsonParameter('slugs')]),
]

/**
 * Eager host registration — the gateway prefers the typert registry over its
 * SRC-marker scan, whose cache can miss late-constructed external services.
 */
export const TYPERT = {
  package: 'dsh-custom-agents',
  face: 'host',
  schemas: [],
  model: { services: [], events: [], objects: [] },
  invocations: AGENT_ROSTER_DESCRIPTORS,
} satisfies TypertContribution

/** Client-side Typert Remote contribution (mounted with ctx.remote.$mount). */
export const TYPERT_REMOTE = {
  package: 'dsh-custom-agents',
  descriptors: AGENT_ROSTER_DESCRIPTORS,
}