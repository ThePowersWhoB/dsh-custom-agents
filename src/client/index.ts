// dsh-custom-agents — client half (browser). PRD v0.3 §6, v0.3.0:
// group mode removed; RPC/mount failures are SURFACED in the popup instead of
// being swallowed silently (the "stuck on loading" diagnostic path).
// Built by tsdown into lib/client.js as a CJS bundle wrapped in
// window.__ModuleLoader__.load({ id, factory }). React is a platform-frozen
// external (require("react")); the shared remote contract is bundled in.
// v0.4.2: deselect affordance, "description:"/"usecase:" tooltip labels, and
// tooltips rendered through a react-dom createPortal so they escape the
// .arp-list overflow-y:auto container (z-index alone cannot escape overflow).
import React from 'react'
import { createPortal } from 'react-dom'
import { TYPERT_REMOTE } from '../remote-contract.js'

export const inject = ['remote', 'slots', 'inputTriggers', 'sessions']

/** Tooltip label prefix: ℹ️ -> "description:", 🎯 -> "usecase:". */
export function tooltipLabel(kind: 'description' | 'usecase'): string {
  return kind === 'description' ? 'description:' : 'usecase:'
}

const createElement = React.createElement

interface ClientContext {
  get(key: string): any
  effect(factory: () => unknown, label?: string): unknown
  reflect: { get(key: string): any }
  slots: { inject(slot: string, factory: () => unknown): void; register(options: Record<string, unknown>, component: unknown): unknown }
  inputTriggers: { registerSource(source: unknown): () => void }
  sessions: { list: { getSnapshot(): { current?: string; byId?: Record<string, { cwd?: string }> } } }
}

// ---- CSS (theme tokens only; light/dark handled by --dsw-alias-* flipping) ----
const css = [
  '.arp-root{position:relative;display:inline-flex;align-items:center;margin-right:6px;z-index:41}',
  '.arp-btn{align-items:center;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;cursor:pointer;display:inline-flex;font-size:15px;height:28px;justify-content:center;padding:0;width:28px;color:var(--dsw-alias-label-primary)}',
  '.arp-btn:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}',
  // v0.8.0: the picker button always shows '@'; a selected agent tints the button
  // (brand color) + a highlighted border so the active selection is unmistakable.
  '.arp-btn-selected{background:var(--dsw-alias-active-bg,var(--dsw-alias-interactive-bg-active));border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:700}',
  '.arp-backdrop{bottom:0;left:0;position:fixed;right:0;top:0;z-index:60}',
  '.arp-panel{background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;bottom:calc(100% + 8px);box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column;left:0;max-height:min(440px,calc(100vh - 120px));position:absolute;width:360px;z-index:61}',
  '.arp-panel-down{bottom:auto;top:calc(100% + 8px)}',
  '.arp-head{align-items:center;border-bottom:1px solid var(--dsw-alias-border-l1);display:flex;gap:6px;padding:8px}',
  '.arp-count{color:var(--dsw-alias-label-caption);font-size:11px;margin-left:auto;white-space:nowrap}',
  '.arp-refresh{background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none;font-size:12px;padding:2px 6px}',
  '.arp-refresh:hover{background:var(--dsw-alias-interactive-bg-hover)}',
  '.arp-clear{align-items:center;background:transparent;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-secondary));cursor:pointer;display:inline-flex;flex:none;font-size:12px;height:22px;justify-content:center;padding:0 8px}',
  '.arp-clear:hover{background:var(--dsw-alias-interactive-bg-hover)}',
  '.arp-filter{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-primary);font-size:12px;margin:6px 8px 0;padding:5px 8px}',
  '.arp-tabs{display:flex;gap:4px;padding:6px 8px 2px;background:transparent}',
  '.arp-tab{flex:1;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:4px 6px;font-size:11px;font-weight:500;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:all .15s ease;text-align:center}',
  '.arp-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
  '.arp-tab-active{background:var(--dsw-alias-bg-overlay);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}',
  '.arp-list{overflow-y:auto;padding:6px 4px 8px}',
  '.arp-row{align-items:center;border-radius:6px;display:flex;gap:6px;padding:4px 6px;position:relative}',
  '.arp-row:hover{background:var(--dsw-alias-interactive-bg-hover)}',
  '.arp-row-selected{outline:1px solid var(--dsw-alias-brand-primary)}',
  '.arp-emoji{flex:none;font-size:14px;text-align:center;width:18px}',
  '.arp-name{color:var(--dsw-alias-label-primary);cursor:pointer;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.arp-desc{color:var(--dsw-alias-label-tertiary);flex:1;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.arp-section{color:var(--dsw-alias-label-caption);font-size:11px;letter-spacing:.04em;margin:8px 6px 2px;text-transform:uppercase}',
  '.arp-div-header{align-items:center;color:var(--dsw-alias-label-secondary);cursor:pointer;display:flex;font-size:11px;font-weight:600;gap:5px;letter-spacing:.04em;margin:8px 6px 2px;text-transform:uppercase}',
  '.arp-div-header:hover{color:var(--dsw-alias-label-primary)}',
  '.arp-div-arrow{flex:none;font-size:9px;width:10px}',
  '.arp-div-count{color:var(--dsw-alias-label-caption);font-weight:400;margin-left:auto;text-transform:none}',
  '.arp-empty{color:var(--dsw-alias-label-tertiary);font-size:12px;padding:12px;text-align:center}',
  '.arp-error{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-primary));font-size:11px;padding:4px 10px;text-align:left;white-space:normal}',
  '.arp-info{color:var(--dsw-alias-label-tertiary);cursor:help;flex:none;font-size:12px;position:relative}',
  '.arp-tip-float{background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.22);color:var(--dsw-alias-label-primary);font-size:12px;max-width:320px;padding:6px 9px;pointer-events:none;position:fixed;white-space:normal;width:280px;z-index:9999}',
  '.arp-tip-label{color:var(--dsw-alias-label-tertiary);font-weight:600;margin-right:4px}',
  // ---- Teams settings panel (settings.section slot, v0.6.0) ----
  '.arp-set{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;max-width:760px;margin:0 auto;padding:8px 16px 24px;min-width:0;width:100%}',
  '.arp-set-head{align-items:center;display:flex;gap:8px}',
  '.arp-set-title{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;margin:0}',
  '.arp-set-actions{margin-left:auto;display:flex;gap:6px}',
  '.arp-set-btn{background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:12px;padding:4px 10px}',
  '.arp-set-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}',
  '.arp-set-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-inverted)}',
  '.arp-set-btn-primary:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 82%,#000);border-color:var(--dsw-alias-brand-primary)}',
  '.arp-set-btn-danger{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-secondary))}',
  '.arp-set-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;display:flex;flex-direction:column;gap:8px;padding:12px}',
  '.arp-set-card-head{align-items:center;display:flex;gap:8px}',
  '.arp-set-collapse{align-items:center;background:transparent;border:0;color:var(--dsw-alias-label-secondary);cursor:pointer;display:inline-flex;flex:none;font-size:12px;padding:2px}',
  '.arp-set-collapse:hover{color:var(--dsw-alias-label-primary)}',
  '.arp-set-card .arp-set-agents{transition:opacity .15s}',
  '.arp-set-card-collapsed .arp-set-agents{display:none}',
  '.arp-set-name{background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-primary);flex:1;font-size:13px;padding:4px 8px}',
  '.arp-set-desc{color:var(--dsw-alias-label-tertiary);font-size:11px}',
  '.arp-set-agents{display:flex;flex-wrap:wrap;gap:6px}',
  '.arp-set-agent{align-items:center;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;color:var(--dsw-alias-label-secondary);cursor:pointer;display:inline-flex;font-size:11px;gap:4px;padding:2px 8px}',
  '.arp-set-agent-on{background:var(--dsw-alias-interactive-bg-active);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}',
  '.arp-set-note{color:var(--dsw-alias-label-caption);font-size:11px}',
  '.arp-set-search{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-primary);font-size:12px;padding:6px 9px;width:100%;box-sizing:border-box}',
  '.arp-set-search-block{margin-bottom:8px}',
  '.arp-set-search-label{display:block;color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:600;margin-bottom:3px}',
  '.arp-set-msg{color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-secondary));font-size:11px}',
  '.arp-set-err{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-primary));font-size:11px;white-space:normal}',
  '.arp-set-empty{color:var(--dsw-alias-label-tertiary);font-size:12px;padding:16px;text-align:center}',
  '.arp-set-tabs{display:flex;gap:8px;margin-bottom:12px;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:8px}',
  '.arp-set-tab{background:transparent;border:none;border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:12px;font-weight:500;padding:6px 12px}',
  '.arp-set-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
  '.arp-set-tab-active{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary);font-weight:600}',
  '.arp-preset-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:10px 12px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px}',
  '.arp-preset-head{display:flex;align-items:center;justify-content:space-between;gap:8px}',
  '.arp-preset-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:6px}',
  '.arp-preset-slug{font-family:monospace;font-size:11px;color:var(--dsw-alias-label-tertiary)}',
  '.arp-preset-desc{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.4}',
  '.arp-preset-actions{display:flex;align-items:center;gap:8px}',
  '.arp-preset-badges{display:flex;gap:4px;align-items:center}',
  '.arp-preset-badge{font-size:10px;padding:1px 6px;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);text-transform:capitalize}',
  '.arp-preset-badge-ws{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
  '.arp-preset-badge-global{border-color:var(--dsw-alias-state-success-primary,#10b981);color:var(--dsw-alias-state-success-primary,#10b981)}',
  '.arp-preset-card-selected{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}',
  '.arp-preset-toolbar{display:flex;align-items:center;justify-content:space-between;padding:8px 0;margin-bottom:8px;border-bottom:1px solid var(--dsw-alias-border-l1);flex-wrap:wrap;gap:8px}',
  '.arp-preset-toolbar-left{display:flex;align-items:center;gap:12px}',
  '.arp-preset-select-all{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary);cursor:pointer;user-select:none}',
  '.arp-preset-checkbox{cursor:pointer;width:15px;height:15px;accent-color:var(--dsw-alias-brand-primary);margin:0}',
  '.arp-preset-count-badge{font-size:11px;color:var(--dsw-alias-label-secondary);padding:2px 6px;border-radius:4px;background:var(--dsw-alias-bg-layer-2)}',
  '.arp-progress-box{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-left:4px solid var(--dsw-alias-brand-primary);border-radius:8px;padding:10px 14px;margin-bottom:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 2px 8px rgba(0,0,0,.06)}',
  '.arp-progress-info{display:flex;align-items:center;justify-content:space-between;gap:8px}',
  '.arp-progress-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}',
  '.arp-progress-spinner{width:13px;height:13px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:arp-spin .7s linear infinite;display:inline-block;flex:none}',
  '@keyframes arp-spin{to{transform:rotate(360deg)}}',
  '.arp-progress-stats{font-size:12px;font-weight:600;color:var(--dsw-alias-brand-primary);display:flex;align-items:center;gap:4px}',
  '.arp-progress-track{background:var(--dsw-alias-bg-layer-2);border-radius:999px;height:6px;overflow:hidden;width:100%;position:relative}',
  '.arp-progress-bar{background:var(--dsw-alias-brand-primary);height:100%;border-radius:999px;transition:width .2s ease-out}',
  '.arp-progress-detail{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--dsw-alias-label-secondary);gap:8px}',
  '.arp-progress-item{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%}',
  '.arp-progress-remaining{color:var(--dsw-alias-label-caption);font-weight:500;white-space:nowrap}',
].join('\n')

const tagId = 'dsh-custom-agents/client.css'
if (typeof document !== 'undefined' && document.querySelector(`style[data-plugin-css="${tagId}"]`) === null) {
  const styleTag = document.createElement('style')
  styleTag.dataset.plugin = 'dsh-custom-agents'
  styleTag.dataset.pluginCss = tagId
  styleTag.textContent = css
  document.head.appendChild(styleTag)
}

interface AgentSummary { slug: string; name: string; emoji: string; description: string; usecase: string; division?: string }
interface CommandSummary { id: string; description: string; argumentHint: string }
interface RosterSummary {
  selected: string | null
  agents: AgentSummary[]
  commands: CommandSummary[]
  ready: boolean
}
interface TipState { kind: 'description' | 'usecase'; text: string; x: number; y: number }
interface TeamConfig { id: string; name: string; agents: string[] }

export function apply(ctx: ClientContext): void {
  const remote = ctx.get('remote')
  let remoteNs: any = null
  let resolveMount: (() => void) | null = null
  let rejectMount: ((error: Error) => void) | null = null
  const mountReady = new Promise<void>((resolve, reject) => { resolveMount = resolve; rejectMount = reject })
  let mountError: string | null = null
  let cachedRoster: RosterSummary = { selected: null, agents: [], commands: [], ready: false }

  // The mounted namespace is a reflected SERVICE KEY ("remote.agentRoster"),
  // NOT a property of the remote service — github-picker precedent.
  ctx.effect(async () => {
    let dispose: (() => void) | undefined
    try {
      dispose = await remote.$mount(TYPERT_REMOTE)
    } catch (err) {
      mountError = err instanceof Error ? err.message : String(err)
      rejectMount!(err as Error)
      throw err
    }
    remoteNs = ctx.reflect.get('remote.agentRoster')
    if (!remoteNs) {
      const missing = new Error('the agentRoster Remote namespace did not mount')
      mountError = missing.message
      rejectMount!(missing)
      throw missing
    }
    resolveMount!()
    void call('getState', sessionCwd()).then((v: any) => {
      if (v && Array.isArray(v.agents)) cachedRoster = v
    }).catch(() => {})
    return () => { remoteNs = undefined; void dispose!() }
  }, 'dsh-custom-agents: mount remote')
  function call(method: string, ...args: unknown[]): Promise<any> {
    return mountReady.then(() => {
      if (!remoteNs || typeof remoteNs[method] !== 'function') throw new Error(`agentRoster/${method} is not mounted`)
      return remoteNs[method](...args)
    }).then((res: any) => {
      if (!res || res.ok !== true) throw new Error(res && res.error ? `${res.error.code}: ${res.error.message}` : `agentRoster/${method} failed`)
      return res.value
    })
  }
  // The current session's workspace cwd. The host RPC path has no exec context,
  // so the CLIENT resolves it from its own ISessions list snapshot (the client
  // mirror of the model-facing fs tools' exec.agent.session.header.cwd) and
  // passes it to getState/refresh so the host resolves .dsh/agents against the
  // session workspace, not the server launch dir.
  function sessionCwd(): string | undefined {
    try {
      const snapshot = ctx.sessions && ctx.sessions.list ? ctx.sessions.list.getSnapshot() : undefined
      const current = snapshot && snapshot.current
      if (current && snapshot.byId && snapshot.byId[current]) return snapshot.byId[current].cwd
      return undefined
    } catch {
      return undefined
    }
  }

  function insertTextIntoInput(textToInsert: string): void {
    if (typeof document === 'undefined') return
    const el = document.querySelector('textarea, .dsw-input-box textarea, [contenteditable="true"]') as any
    if (!el) return
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
      const start = el.selectionStart ?? el.value.length
      const end = el.selectionEnd ?? el.value.length
      const before = el.value.slice(0, start)
      const after = el.value.slice(end)
      el.value = before + textToInsert + after
      el.selectionStart = el.selectionEnd = start + textToInsert.length
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.focus()
    } else if (el.isContentEditable) {
      el.focus()
      document.execCommand('insertText', false, textToInsert)
    }
  }

  // ---- picker component ----
  function RosterPicker() {
    const stateSt = React.useState<RosterSummary>(cachedRoster.ready ? cachedRoster : { selected: null, agents: [], commands: [], ready: false })
    const state = stateSt[0]
    const setState = stateSt[1]
    const errSt = React.useState<string | null>(null)
    const loadErr = errSt[0] || mountError
    const setError = errSt[1]
    const openSt = React.useState(false)
    const open = openSt[0]
    const setOpen = openSt[1]
    const filterSt = React.useState('')
    const filter = filterSt[0]
    const setFilter = filterSt[1]
    const tipSt = React.useState<TipState | null>(null)
    const tip = tipSt[0]
    const setTip = tipSt[1]
    const hideTip = () => setTip(null)
    // v0.7.0: per-team expand/collapse. Default collapsed so the picker does not
    // scroll far; clicking a team header toggles its member rows.
    const expandedSt = React.useState<Record<string, boolean>>({})
    const expanded = expandedSt[0]
    const setExpanded = expandedSt[1]
    const toggleDiv = (div: string) => setExpanded((prev) => ({ ...prev, [div]: !prev[div] }))

    const btnRef = typeof (React as any).useRef === 'function' ? (React as any).useRef(null) : { current: null }
    const placementSt = React.useState<{ maxHeight?: number; openDownwards?: boolean }>({})
    const placement = placementSt[0]
    const setPlacement = placementSt[1]
    const tabSt = React.useState<'agents' | 'commands'>('agents')
    const tab = tabSt[0]
    const setTab = tabSt[1]
    function showTip(kind: 'description' | 'usecase', text: string, e: any) {
      const rect = e.currentTarget.getBoundingClientRect()
      setTip({ kind, text, x: rect.left, y: rect.bottom + 6 })
    }

    const updatePlacement = React.useCallback(() => {
      if (!btnRef.current || typeof window === 'undefined') return
      const rect = btnRef.current.getBoundingClientRect()
      const spaceAbove = rect.top - 16
      const spaceBelow = window.innerHeight - rect.bottom - 16
      const openDownwards = spaceAbove < 280 && spaceBelow > spaceAbove
      const available = openDownwards ? spaceBelow : spaceAbove
      const maxHeight = Math.max(200, Math.min(440, available))
      setPlacement({ maxHeight, openDownwards })
    }, [])

    React.useEffect(() => {
      if (!open) return
      updatePlacement()
      window.addEventListener('resize', updatePlacement)
      window.addEventListener('scroll', updatePlacement, true)
      return () => {
        window.removeEventListener('resize', updatePlacement)
        window.removeEventListener('scroll', updatePlacement, true)
      }
    }, [open, updatePlacement])
    const refresh = React.useCallback(() => {
      call('getState', sessionCwd()).then(
        (v: any) => {
          setError(null)
          if (v) {
            cachedRoster = v
            setState(v)
          }
        },
        (e: unknown) => { setError(e instanceof Error ? e.message : String(e)) },
      )
    }, [])
    React.useEffect(() => {
      refresh()
      const timer = setInterval(() => {
        if (open) refresh()
      }, 15000)
      return () => { clearInterval(timer) }
    }, [open, refresh])
    React.useEffect(() => { if (open) refresh() }, [open, refresh]) // re-poll on open (PRD §6)
    const q = filter.toLowerCase()
    const filteredAgents = state.agents.filter((a) => !q
      || a.slug.toLowerCase().includes(q)
      || a.name.toLowerCase().includes(q)
      || (a.division ?? '').toLowerCase().includes(q))
    const filteredCommands = state.commands.filter((c) => !q
      || c.id.toLowerCase().includes(q)
      || (c.description && c.description.toLowerCase().includes(q)))

    // Group agents by team division (from the settings-backed teams), preserving
    // the order in which each division is first encountered.
    const divOrder: string[] = []
    const divMap: Map<string, AgentSummary[]> = new Map()
    for (const a of filteredAgents) {
      const div = a.division?.trim() || 'Other'
      if (!divMap.has(div)) { divMap.set(div, []); divOrder.push(div) }
      divMap.get(div)!.push(a)
    }
    const agentRows: React.ReactNode[] = []
    for (const div of divOrder) {
      const members = divMap.get(div)!
      const isOpen = !!expanded[div]
      agentRows.push(createElement('div', { key: 'div-' + div, className: 'arp-div-header', onClick: () => toggleDiv(div), title: isOpen ? 'Collapse team' : 'Expand team' },
        createElement('span', { className: 'arp-div-arrow' }, isOpen ? '\u25BE' : '\u25B8'),
        createElement('span', {}, div),
        createElement('span', { className: 'arp-div-count' }, members.length + (members.length === 1 ? ' agent' : ' agents')),
      ))
      if (!isOpen) continue
      for (const a of members) {
        agentRows.push(createElement('div', { key: a.slug, className: 'arp-row' },
          createElement('span', { className: 'arp-emoji' }, a.emoji || '\u{1F916}'),
          // v0.9.0: clicking an agent inserts @slug into the chat composer
          createElement('span', { className: 'arp-name', onClick: () => {
            insertTextIntoInput(`@${a.slug} `)
            setOpen(false)
          }, title: `Click to insert @${a.slug} into chat` }, a.name),
          a.description ? createElement('span', { className: 'arp-info', tabIndex: 0,
            onMouseEnter: (e: any) => showTip('description', a.description, e),
            onFocus: (e: any) => showTip('description', a.description, e),
            onMouseLeave: hideTip, onBlur: hideTip }, '\u2139\uFE0F') : null,
          a.usecase ? createElement('span', { className: 'arp-info', tabIndex: 0,
            onMouseEnter: (e: any) => showTip('usecase', a.usecase, e),
            onFocus: (e: any) => showTip('usecase', a.usecase, e),
            onMouseLeave: hideTip, onBlur: hideTip }, '\uD83C\uDFAF') : null,
        ))
      }
    }
    const commandRows = filteredCommands
      .slice(0, 200)
      .map((c) => createElement('div', { key: c.id, className: 'arp-row' },
        createElement('span', { className: 'arp-emoji' }, '\u2328\uFE0F'),
        createElement('span', {
          className: 'arp-name',
          onClick: () => {
            insertTextIntoInput(`/${c.id} `)
            setOpen(false)
          },
          title: `Click to insert /${c.id} into chat`
        }, '/' + c.id),
        createElement('span', { className: 'arp-desc' }, c.description || c.argumentHint || ''),
      ))
    const errorBanner = loadErr
      ? createElement('div', { className: 'arp-error' }, 'Roster unavailable: ' + loadErr + ' (will keep retrying)')
      : null
    // Tooltip rendered OUTSIDE the popup tree via a portal so it is never clipped
    // by .arp-list{overflow-y:auto}; positioned fixed at the hovered icon, high
    // z-index so it sits above the panel.
    const tooltip = tip && typeof document !== 'undefined'
      ? createPortal(
          createElement('div', { className: 'arp-tip-float', style: { left: tip.x, top: tip.y } },
            createElement('span', { className: 'arp-tip-label' }, tooltipLabel(tip.kind) + ' '),
            tip.text),
          document.body)
      : null
    return createElement('div', { className: 'arp-root' },
      // v0.9.0: the picker button always renders '@' without locking a sticky session state
      createElement('button', {
        ref: btnRef,
        className: 'arp-btn',
        title: 'Agent roster (click to insert @expert into chat)',
        onClick: (e: any) => { e.stopPropagation(); setOpen((o: boolean) => !o) }
      }, '@'),
      open ? createElement('div', { className: 'arp-backdrop', onClick: () => { setOpen(false) } }) : null,
      open ? createElement('div', {
        className: 'arp-panel' + (placement.openDownwards ? ' arp-panel-down' : ''),
        style: placement.maxHeight ? {
          maxHeight: placement.maxHeight + 'px',
          ...(placement.openDownwards ? { bottom: 'auto', top: 'calc(100% + 8px)' } : {})
        } : undefined,
        onClick: (e: any) => { e.stopPropagation() }
      },
        createElement('div', { className: 'arp-head' },
          createElement('button', { className: 'arp-refresh', title: 'Reload roster from disk', onClick: (e: any) => { e.stopPropagation(); void call('refresh', sessionCwd()).then(refresh, refresh) } }, '\u21BB'),
          createElement('span', { className: 'arp-count' }, `${state.agents.length} agents \u00B7 ${state.commands.length} commands`),
        ),
        createElement('div', { className: 'arp-tabs' },
          createElement('button', {
            className: 'arp-tab' + (tab === 'agents' ? ' arp-tab-active' : ''),
            onClick: () => setTab('agents')
          }, `Agents (${filteredAgents.length})`),
          createElement('button', {
            className: 'arp-tab' + (tab === 'commands' ? ' arp-tab-active' : ''),
            onClick: () => setTab('commands')
          }, `Commands (${filteredCommands.length})`),
        ),
        createElement('input', {
          className: 'arp-filter',
          placeholder: tab === 'agents' ? 'Filter agents\u2026' : 'Filter slash commands\u2026',
          value: filter,
          onChange: (e: any) => {
            const v = e.target.value
            setFilter(v)
            if (v.startsWith('/') && tab !== 'commands') setTab('commands')
          }
        }),
        createElement('div', { className: 'arp-list' },
          errorBanner,
          tab === 'agents'
            ? (state.agents.length === 0
                ? createElement('div', { className: 'arp-empty' }, loadErr ? null : (state.ready ? 'Roster is empty' : 'Loading roster\u2026'))
                : agentRows)
            : (filteredCommands.length === 0
                ? createElement('div', { className: 'arp-empty' }, 'No commands match filter')
                : commandRows),
        ),
      ) : null,
      tooltip,
    )
  }

  // ---- Teams settings panel (settings.section slot, v0.6.0) ----
  // Reads the live roster (agents) + the settings-backed teams, lets the user
  // create/rename/delete teams and toggle which agents belong to each, then
  // persists via setTeams (host settings namespace). Settings assignment is
  // authoritative for the picker's division grouping.
  function TeamsPanel(props: any) {
    const agentsSt = React.useState<AgentSummary[]>([])
    const teamsSt = React.useState<TeamConfig[]>([])
    const errSt = React.useState<string | null>(null)
    const msgSt = React.useState<string | null>(null)
    const agents = agentsSt[0]; const setAgents = agentsSt[1]
    const teams = teamsSt[0]; const setTeams = teamsSt[1]
    const err = errSt[0]; const setErr = errSt[1]
    const msg = msgSt[0]; const setMsg = msgSt[1]
    // v0.7.0: per-team collapse (settings panel) + export/import.
    const collapsedSt = React.useState<Record<string, boolean>>({})
    const collapsed = collapsedSt[0]
    const setCollapsed = collapsedSt[1]
    // v0.7.2: global agent search filter (slug/name/description) for the team cards.
    const searchSt = React.useState('')
    const search = searchSt[0]
    const setSearch = searchSt[1]
    // v0.7.3: team-name search filter (narrows which team cards are shown).
    const teamSearchSt = React.useState('')
    const teamSearch = teamSearchSt[0]
    const setTeamSearch = teamSearchSt[1]
    // v0.9.0: convert agents to presets with optional overwrite
    const overwriteSt = React.useState(false)
    const overwrite = overwriteSt[0]
    const setOverwrite = overwriteSt[1]
    const syncingSt = React.useState(false)
    const syncing = syncingSt[0]
    const setSyncing = syncingSt[1]
    // v0.9.0: tab switching between Teams and Installed Presets
    const tabSt = React.useState<'teams' | 'presets'>('teams')
    const tab = tabSt[0]
    const setTab = tabSt[1]
    const presetsSt = React.useState<Array<{ slug: string; name: string; description: string; locations: string[] }>>([])
    const presets = presetsSt[0]
    const setPresets = presetsSt[1]
    const presetsLoadingSt = React.useState(false)
    const presetsLoading = presetsLoadingSt[0]
    const setPresetsLoading = presetsLoadingSt[1]
    const presetSearchSt = React.useState('')
    const presetSearch = presetSearchSt[0]
    const setPresetSearch = presetSearchSt[1]
    const deletingSlugSt = React.useState<string | null>(null)
    const deletingSlug = deletingSlugSt[0]
    const setDeletingSlug = deletingSlugSt[1]
    const selectedPresetSlugsSt = React.useState<string[]>([])
    const selectedPresetSlugs = selectedPresetSlugsSt[0]
    const setSelectedPresetSlugs = selectedPresetSlugsSt[1]
    const bulkDeletingSt = React.useState(false)
    const bulkDeleting = bulkDeletingSt[0]
    const setBulkDeleting = bulkDeletingSt[1]

    interface ProgressTrackerState {
      active: boolean
      mode: 'convert' | 'delete' | 'idle'
      title: string
      current: number
      total: number
      currentItem: string
      remaining: number
    }
    const progressSt = React.useState<ProgressTrackerState>({
      active: false,
      mode: 'idle',
      title: '',
      current: 0,
      total: 0,
      currentItem: '',
      remaining: 0,
    })
    const progress = progressSt[0]
    const setProgress = progressSt[1]

    const loadPresets = React.useCallback(() => {
      setPresetsLoading(true)
      call('listPresets').then(
        (list: any) => {
          setPresets(Array.isArray(list) ? list : [])
          setPresetsLoading(false)
        },
        (e: unknown) => {
          setPresetsLoading(false)
          setErr(e instanceof Error ? e.message : String(e))
        },
      )
    }, [])

    const fileRef = React.useRef<HTMLInputElement>(null)
    const load = React.useCallback(() => {
      Promise.all([call('getState', sessionCwd()), call('getTeams')]).then(
        (pair: any[]) => {
          setAgents((pair[0] && pair[0].agents) || [])
          const loaded: TeamConfig[] = (pair[1] || []).map((t: any) => ({ id: t.id, name: t.name, agents: (t.agents || []).slice() }))
          setTeams(loaded)
          setErr(null)
        },
        (e: unknown) => setErr(e instanceof Error ? e.message : String(e)),
      )
      loadPresets()
    }, [loadPresets])
    React.useEffect(() => { load() }, [load])
    const addTeam = () => setTeams([...teams, { id: 'team-' + Date.now(), name: 'New Team', agents: [] }])
    const renameTeam = (id: string, name: string) => setTeams(teams.map((t) => (t.id === id ? { ...t, name } : t)))
    const removeTeam = (id: string) => setTeams(teams.filter((t) => t.id !== id))
    const toggleAgent = (teamId: string, slug: string) => setTeams(teams.map((t) => t.id === teamId
      ? { ...t, agents: t.agents.includes(slug) ? t.agents.filter((s) => s !== slug) : [...t.agents, slug] }
      : t))
    const save = () => {
      const clean = teams.filter((t) => t.id && t.name && t.name.trim())
      setMsg('Saving ' + clean.length + ' team(s)\u2026')
      const onSave = (v: any) => {
        setMsg('Saved ' + clean.length + ' team(s)')
        const saved: TeamConfig[] = ((v && v.teams) || clean).map((t: any) => ({ id: t.id, name: t.name, agents: (t.agents || []).slice() }))
        setTeams(saved)
        setErr(null)
      }
      call('setTeams', clean).then(onSave, (e: unknown) => {
        setMsg(null)
        setErr(e instanceof Error ? e.message : String(e))
      })
    }
    // Convert to Presets: calls the host syncPresets RPC in chunks with real-time progress tracker
    const convertPresets = async () => {
      if (progress.active || syncing) return
      setSyncing(true)
      setErr(null)
      setMsg(null)

      try {
        let targetAgents: AgentSummary[] = agents
        if (!targetAgents || targetAgents.length === 0) {
          const st: any = await call('getState', sessionCwd()).catch(() => null)
          if (st && Array.isArray(st.agents)) targetAgents = st.agents
        }

        const total = targetAgents ? targetAgents.length : 0
        if (total === 0) {
          setProgress({
            active: true,
            mode: 'convert',
            title: 'Converting presets\u2026',
            current: 0,
            total: 1,
            currentItem: 'All agents',
            remaining: 1,
          })
          const res: any = await call('syncPresets', { overwrite })
          setProgress({
            active: true,
            mode: 'convert',
            title: 'Conversion complete',
            current: 1,
            total: 1,
            currentItem: 'Done',
            remaining: 0,
          })
          setMsg((res && res.message) || 'Converted presets successfully')
          loadPresets()
          setTimeout(() => setProgress((p) => ({ ...p, active: false })), 2000)
          setSyncing(false)
          return
        }

        const BATCH_SIZE = 25
        let processed = 0
        setProgress({
          active: true,
          mode: 'convert',
          title: 'Converting agents to presets\u2026',
          current: 0,
          total,
          currentItem: targetAgents[0]?.name || targetAgents[0]?.slug || '',
          remaining: total,
        })

        for (let i = 0; i < targetAgents.length; i += BATCH_SIZE) {
          const chunk = targetAgents.slice(i, i + BATCH_SIZE)
          const chunkSlugs = chunk.map((a) => a.slug)
          const lastItem = chunk[chunk.length - 1]

          await call('syncPresets', { overwrite, slugs: chunkSlugs })
          processed += chunk.length
          const remaining = Math.max(0, total - processed)

          setProgress({
            active: true,
            mode: 'convert',
            title: 'Converting agents to presets\u2026',
            current: processed,
            total,
            currentItem: lastItem?.name || lastItem?.slug || '',
            remaining,
          })
        }

        setProgress({
          active: true,
          mode: 'convert',
          title: 'Presets converted successfully!',
          current: total,
          total,
          currentItem: 'Completed all presets',
          remaining: 0,
        })
        setMsg('Converted ' + total + ' presets successfully.')
        loadPresets()
        setTimeout(() => setProgress((p) => ({ ...p, active: false })), 2200)
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : String(e))
        setProgress((p) => ({ ...p, active: false }))
      } finally {
        setSyncing(false)
      }
    }

    // Delete an installed preset from both workspace and global locations with progress tracking
    const deletePresetItem = (slug: string) => {
      if (progress.active || deletingSlug) return
      setDeletingSlug(slug)
      setErr(null)
      setMsg(null)

      setProgress({
        active: true,
        mode: 'delete',
        title: 'Deleting preset "' + slug + '"\u2026',
        current: 0,
        total: 1,
        currentItem: slug,
        remaining: 1,
      })

      // Optimistic instant UI update
      setPresets((prev) => prev.filter((p) => p.slug !== slug))
      setSelectedPresetSlugs((prev) => prev.filter((s) => s !== slug))

      call('deletePreset', slug).then(
        (res: any) => {
          setDeletingSlug(null)
          setProgress({
            active: true,
            mode: 'delete',
            title: 'Deleted preset "' + slug + '"',
            current: 1,
            total: 1,
            currentItem: slug,
            remaining: 0,
          })
          setMsg((res && res.message) || ('Deleted preset "' + slug + '"'))
          setTimeout(() => setProgress((p) => ({ ...p, active: false })), 1500)
        },
        (e: unknown) => {
          setDeletingSlug(null)
          setErr(e instanceof Error ? e.message : String(e))
          setProgress((p) => ({ ...p, active: false }))
          loadPresets()
        },
      )
    }

    // Bulk delete selected installed presets in chunks with real-time progress tracker
    const deleteSelectedPresets = async () => {
      if (progress.active || bulkDeleting) return
      const targets = selectedPresetSlugs.slice()
      if (targets.length === 0) return
      setBulkDeleting(true)
      setErr(null)
      setMsg(null)

      const total = targets.length
      const BATCH_SIZE = 20
      let processed = 0

      setProgress({
        active: true,
        mode: 'delete',
        title: 'Deleting selected presets\u2026',
        current: 0,
        total,
        currentItem: targets[0] || '',
        remaining: total,
      })

      try {
        for (let i = 0; i < targets.length; i += BATCH_SIZE) {
          const chunk = targets.slice(i, i + BATCH_SIZE)
          // Optimistically remove chunk from UI
          setPresets((prev) => prev.filter((p) => !chunk.includes(p.slug)))
          setSelectedPresetSlugs((prev) => prev.filter((s) => !chunk.includes(s)))

          await call('deletePresets', chunk)
          processed += chunk.length
          const remaining = Math.max(0, total - processed)

          setProgress({
            active: true,
            mode: 'delete',
            title: 'Deleting selected presets\u2026',
            current: processed,
            total,
            currentItem: chunk[chunk.length - 1] || '',
            remaining,
          })
        }

        setProgress({
          active: true,
          mode: 'delete',
          title: 'Presets deleted successfully!',
          current: total,
          total,
          currentItem: 'Completed',
          remaining: 0,
        })
        setMsg('Deleted ' + total + ' preset(s) successfully.')
        loadPresets()
        setTimeout(() => setProgress((p) => ({ ...p, active: false })), 2000)
      } catch (e: unknown) {
        setErr(e instanceof Error ? e.message : String(e))
        loadPresets()
        setProgress((p) => ({ ...p, active: false }))
      } finally {
        setBulkDeleting(false)
      }
    }
    // Export: read the saved teams (bare array) and download as a JSON file.
    const exportTeams = () => {
      call('getTeamsExport').then((arr: any) => {
        const teamsToExport = Array.isArray(arr) && arr.length > 0 ? arr : (teams.length > 0 ? teams : [])
        const payload = JSON.stringify(teamsToExport, null, 2)
        const blob = new Blob([payload], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'dsh-custom-agents-teams.json'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        setMsg('Exported ' + teamsToExport.length + ' team(s)')
        setErr(null)
      }, (e: unknown) => {
        if (teams.length > 0) {
          const payload = JSON.stringify(teams, null, 2)
          const blob = new Blob([payload], { type: 'application/json' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = 'dsh-custom-agents-teams.json'
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
          setMsg('Exported ' + teams.length + ' team(s) from current view')
          setErr(null)
        } else {
          setErr(e instanceof Error ? e.message : String(e))
        }
      })
    }
    // Import: read a JSON file, parse, validate whole-import on the host (reject
    // on any error), and persist via setTeamsImport.
    const importTeams = (ev: any) => {
      const inputEl = ev && ev.target
      const file = inputEl && inputEl.files && inputEl.files[0]
      if (inputEl) inputEl.value = '' // Clear input so the same file can be re-imported
      if (!file) { setErr('No file selected'); return }
      setMsg('Reading file for import\u2026')
      file.text().then((text: string) => {
        let parsed: unknown
        try { parsed = JSON.parse(text) } catch (e: unknown) {
          throw new Error('Invalid JSON: ' + (e instanceof Error ? e.message : String(e)))
        }
        if (!Array.isArray(parsed)) {
          throw new Error('Expected an array of teams')
        }
        const cleanTeams: TeamConfig[] = parsed.map((t: any, idx: number) => ({
          id: String(t?.id || ('team-' + Date.now() + '-' + idx)).trim(),
          name: String(t?.name || 'Untitled Team').trim(),
          agents: Array.isArray(t?.agents) ? t.agents.map((s: any) => String(s).trim()).filter(Boolean) : [],
        }))
        // Call setTeamsImport; if the gateway reports method-unavailable (e.g. host running prior build), fallback gracefully to setTeams
        return call('setTeamsImport', cleanTeams).catch((rpcErr: unknown) => {
          const errMsg = rpcErr instanceof Error ? rpcErr.message : String(rpcErr)
          if (errMsg.includes('setTeamsImport') || errMsg.includes('method-unavailable')) {
            return call('setTeams', cleanTeams)
          }
          throw rpcErr
        }).then((v: any) => {
          setMsg('Imported and saved ' + cleanTeams.length + ' team(s)')
          setTeams(cleanTeams)
          setErr(null)
          return v
        })
      }).catch((e: unknown) => {
        setMsg(null)
        setErr(e instanceof Error ? e.message : String(e))
      })
    }
    // v0.7.x team-exclusivity: which team OWNS each assigned slug. First team (by
    // array order) wins if stale state ever duplicates a slug across teams, so an
    // agent can be affiliated with exactly one team and never renders twice.
    const slugOwners: Record<string, string> = {}
    for (const t of teams) for (const slug of t.agents ?? []) if (slugOwners[slug] === undefined) slugOwners[slug] = t.id
    // v0.7.2: global search predicate on slug/name/description (case-insensitive).
    const q = search.trim().toLowerCase()
    const matchesSearch = (a: AgentSummary) => !q
      || a.slug.toLowerCase().includes(q)
      || a.name.toLowerCase().includes(q)
      || (a.description ?? '').toLowerCase().includes(q)
    const agentChip = (a: AgentSummary, teamId: string, assigned: boolean) => {
      return createElement('button', { key: a.slug, type: 'button',
        className: 'arp-set-agent' + (assigned ? ' arp-set-agent-on' : ''), title: assigned ? 'Remove from team' : 'Add to team',
        onClick: () => toggleAgent(teamId, a.slug) }, a.emoji || '\u{1F916}', ' ', a.name)
    }
    // v0.7.3: team-name filter predicate — a team card is shown only if its name
    // matches (case-insensitive); empty/whitespace query shows all teams.
    const teamQ = teamSearch.trim().toLowerCase()
    const matchesTeam = (t: TeamConfig) => !teamQ || t.name.toLowerCase().includes(teamQ)
    const visibleTeams = teams.filter(matchesTeam)
    const teamCards = visibleTeams.map((t) => {
      // v0.7.3: teams default COLLAPSED unless the user explicitly expands them.
      const isCollapsed = collapsed[t.id] !== true
      // An agent appears in a team card ONLY if it is this team's own assigned
      // agent (remove chip) or is unassigned anywhere (add candidate). An agent
      // owned by a DIFFERENT team is hidden here, so it can never be added to a
      // second team.
      const assignedToThis = agents.filter((a) => slugOwners[a.slug] === t.id && matchesSearch(a))
      const unassigned = agents.filter((a) => slugOwners[a.slug] === undefined && matchesSearch(a))
      return createElement('div', { key: t.id, className: 'arp-set-card' + (isCollapsed ? ' arp-set-card-collapsed' : '') },
        createElement('div', { className: 'arp-set-card-head' },
          createElement('button', { type: 'button', className: 'arp-set-collapse', title: isCollapsed ? 'Expand team' : 'Collapse team',
            onClick: () => setCollapsed((prev) => ({ ...prev, [t.id]: !prev[t.id] })) }, isCollapsed ? '\u25B8' : '\u25BE'),
          createElement('input', { className: 'arp-set-name', value: t.name, placeholder: 'Team name',
            onChange: (e: any) => renameTeam(t.id, e.target.value) }),
          createElement('button', { type: 'button', className: 'arp-set-btn arp-set-btn-danger', onClick: () => removeTeam(t.id) }, 'Delete'),
        ),
        createElement('div', { className: 'arp-set-agents' },
          assignedToThis.map((a) => agentChip(a, t.id, true)),
          unassigned.map((a) => agentChip(a, t.id, false)),
        ),
      )
    })

    // v0.9.0: filtered installed presets
    const presetQ = presetSearch.trim().toLowerCase()
    const filteredPresets = presets.filter((p) => !presetQ
      || p.slug.toLowerCase().includes(presetQ)
      || p.name.toLowerCase().includes(presetQ)
      || (p.description ?? '').toLowerCase().includes(presetQ))

    const filteredSlugs = filteredPresets.map((p) => p.slug)
    const allFilteredSelected = filteredSlugs.length > 0 && filteredSlugs.every((s) => selectedPresetSlugs.includes(s))
    const someFilteredSelected = !allFilteredSelected && filteredSlugs.some((s) => selectedPresetSlugs.includes(s))

    const toggleSelectAll = () => {
      if (allFilteredSelected) {
        setSelectedPresetSlugs((prev) => prev.filter((s) => !filteredSlugs.includes(s)))
      } else {
        setSelectedPresetSlugs((prev) => Array.from(new Set([...prev, ...filteredSlugs])))
      }
    }

    const togglePresetSelection = (slug: string) => {
      setSelectedPresetSlugs((prev) =>
        prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
      )
    }

    const pct = progress.total > 0 ? Math.min(100, Math.round((progress.current / progress.total) * 100)) : 0
    const isBusy = syncing || bulkDeleting || deletingSlug !== null || progress.active

    const progressBar = progress.active
      ? createElement('div', { key: 'progress-box', className: 'arp-progress-box' },
          createElement('div', { className: 'arp-progress-info' },
            createElement('div', { className: 'arp-progress-title' },
              progress.remaining > 0 ? createElement('span', { className: 'arp-progress-spinner' }) : '\u2713 ',
              progress.title,
            ),
            createElement('div', { className: 'arp-progress-stats' },
              createElement('span', { className: 'arp-progress-count' }, progress.current + ' / ' + progress.total),
              createElement('span', { className: 'arp-progress-pct' }, ' (' + pct + '%)'),
            ),
          ),
          createElement('div', { className: 'arp-progress-track' },
            createElement('div', {
              className: 'arp-progress-bar',
              style: { width: pct + '%' },
            }),
          ),
          createElement('div', { className: 'arp-progress-detail' },
            createElement('span', { className: 'arp-progress-item' },
              progress.remaining > 0
                ? ['Processing: ', createElement('strong', { key: 'item' }, progress.currentItem)]
                : 'All operations finished',
            ),
            createElement('span', { className: 'arp-progress-remaining' },
              progress.remaining > 0 ? progress.remaining + ' remaining' : 'Complete',
            ),
          ),
        )
      : null

    const presetCards = filteredPresets.map((p) => {
      const isSelected = selectedPresetSlugs.includes(p.slug)
      return createElement('div', {
        key: p.slug,
        className: 'arp-preset-card' + (isSelected ? ' arp-preset-card-selected' : ''),
      },
        createElement('div', { className: 'arp-preset-head' },
          createElement('div', { className: 'arp-preset-title' },
            createElement('input', {
              type: 'checkbox',
              className: 'arp-preset-checkbox',
              checked: isSelected,
              disabled: isBusy,
              onChange: () => togglePresetSelection(p.slug),
              title: isSelected ? 'Deselect preset' : 'Select preset for bulk deletion',
            }),
            p.name,
            createElement('span', { className: 'arp-preset-slug' }, ' (' + p.slug + ')'),
          ),
          createElement('div', { className: 'arp-preset-actions' },
            createElement('div', { className: 'arp-preset-badges' },
              (p.locations || []).map((loc) =>
                createElement('span', { key: loc, className: 'arp-preset-badge' + (loc === 'workspace' ? ' arp-preset-badge-ws' : ' arp-preset-badge-global') }, loc),
              ),
            ),
            createElement('button', {
              type: 'button',
              className: 'arp-set-btn arp-set-btn-danger',
              disabled: isBusy,
              onClick: () => deletePresetItem(p.slug),
            }, deletingSlug === p.slug ? 'Deleting\u2026' : 'Delete'),
          ),
        ),
        p.description ? createElement('div', { className: 'arp-preset-desc' }, p.description) : null,
      )
    })

    return createElement('div', { className: 'arp-set' },
      createElement('div', { className: 'arp-set-head' },
        createElement('h2', { className: 'arp-set-title' }, tab === 'presets' ? 'Installed Presets' : 'Agent Teams'),
        props && typeof props.close === 'function'
          ? createElement('button', { type: 'button', className: 'arp-set-btn', onClick: props.close }, 'Close')
          : null,
        tab === 'teams'
          ? createElement('div', { className: 'arp-set-actions' },
              createElement('button', { type: 'button', className: 'arp-set-btn', onClick: exportTeams }, 'Export'),
              createElement('button', { type: 'button', className: 'arp-set-btn', onClick: () => { if (fileRef.current) fileRef.current.click() } }, 'Import'),
              createElement('input', { ref: fileRef, type: 'file', accept: '.json,application/json', style: { display: 'none' }, onChange: importTeams }),
              createElement('button', { type: 'button', className: 'arp-set-btn', onClick: addTeam }, 'New team'),
              createElement('button', { type: 'button', className: 'arp-set-btn arp-set-btn-primary', onClick: save }, 'Save'),
            )
          : createElement('div', { className: 'arp-set-actions' },
              createElement('label', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--dsw-alias-label-secondary)', cursor: isBusy ? 'not-allowed' : 'pointer', userSelect: 'none' } },
                createElement('input', { type: 'checkbox', checked: overwrite, disabled: isBusy, onChange: (e: any) => setOverwrite(e.target.checked) }),
                'Overwrite',
              ),
              createElement('button', { type: 'button', className: 'arp-set-btn', disabled: isBusy, onClick: convertPresets, title: 'Convert all .dsh/agents into DSH agent presets' }, syncing ? 'Converting\u2026' : 'Convert to Presets'),
              createElement('button', { type: 'button', className: 'arp-set-btn', disabled: presetsLoading || isBusy, onClick: loadPresets, title: 'Refresh installed presets' }, presetsLoading ? 'Refreshing\u2026' : 'Refresh'),
            ),
      ),
      createElement('div', { className: 'arp-set-tabs' },
        createElement('button', {
          type: 'button',
          className: 'arp-set-tab' + (tab === 'teams' ? ' arp-set-tab-active' : ''),
          onClick: () => setTab('teams'),
        }, 'Agent Teams (' + teams.length + ')'),
        createElement('button', {
          type: 'button',
          className: 'arp-set-tab' + (tab === 'presets' ? ' arp-set-tab-active' : ''),
          onClick: () => { setTab('presets'); loadPresets(); },
        }, 'Installed Presets (' + presets.length + ')'),
      ),
      tab === 'teams'
        ? [
            createElement('div', { key: 'search-teams', className: 'arp-set-search-block' },
              createElement('label', { className: 'arp-set-search-label' }, 'Filter teams'),
              createElement('input', { className: 'arp-set-search arp-set-teamsearch', type: 'search', placeholder: 'Search teams\u2026', value: teamSearch, onChange: (e: any) => setTeamSearch(e.target.value) })),
            createElement('div', { key: 'search-agents', className: 'arp-set-search-block' },
              createElement('label', { className: 'arp-set-search-label' }, 'Filter agents'),
              createElement('input', { className: 'arp-set-search', type: 'search', placeholder: 'Search agents\u2026', value: search, onChange: (e: any) => setSearch(e.target.value) })),
            createElement('div', { key: 'note-teams', className: 'arp-set-note' }, 'Create teams and click agents to assign them. These assignments are the only source of the picker\u2019s division grouping. Agents you remove from .dsh/agents drop out automatically; re-adding one re-joins its team.'),
            err ? createElement('div', { key: 'err', className: 'arp-set-err' }, 'Error: ' + err) : null,
            msg ? createElement('div', { key: 'msg', className: 'arp-set-msg' }, msg) : null,
            teams.length === 0
              ? createElement('div', { key: 'empty-teams', className: 'arp-set-empty' }, agents.length ? 'No teams yet \u2014 create one above.' : 'Loading roster\u2026')
              : (visibleTeams.length === 0
                  ? createElement('div', { key: 'empty-match', className: 'arp-set-empty' }, 'No teams match \u2014 adjust the team search.')
                  : teamCards),
          ]
        : [
            progressBar,
            createElement('div', { key: 'search-presets', className: 'arp-set-search-block' },
              createElement('label', { className: 'arp-set-search-label' }, 'Filter presets'),
              createElement('input', { className: 'arp-set-search', type: 'search', placeholder: 'Search installed presets by name or slug\u2026', value: presetSearch, onChange: (e: any) => setPresetSearch(e.target.value) })),
            createElement('div', { key: 'note-presets', className: 'arp-set-note' }, 'Agent presets installed in workspace (.dsh/.agent-presets) and global (~/.dsh/.agent-presets). Presets are selected directly from DSH\u2019s top Mode/Preset dropdown. Deleting removes the preset from both locations.'),
            filteredPresets.length > 0
              ? createElement('div', { key: 'presets-toolbar', className: 'arp-preset-toolbar' },
                  createElement('div', { className: 'arp-preset-toolbar-left' },
                    createElement('label', { className: 'arp-preset-select-all' },
                      createElement('input', {
                        type: 'checkbox',
                        className: 'arp-preset-checkbox',
                        checked: allFilteredSelected,
                        disabled: isBusy,
                        ref: (el: HTMLInputElement | null) => { if (el) el.indeterminate = someFilteredSelected },
                        onChange: toggleSelectAll,
                      }),
                      allFilteredSelected ? 'Deselect all' : 'Mark all (' + filteredPresets.length + ')',
                    ),
                    selectedPresetSlugs.length > 0
                      ? createElement('span', { className: 'arp-preset-count-badge' }, selectedPresetSlugs.length + ' selected')
                      : null,
                  ),
                  selectedPresetSlugs.length > 0
                    ? createElement('div', { className: 'arp-preset-actions' },
                        createElement('button', {
                          type: 'button',
                          className: 'arp-set-btn arp-set-btn-danger',
                          disabled: isBusy,
                          onClick: deleteSelectedPresets,
                          title: 'Delete ' + selectedPresetSlugs.length + ' selected preset(s)',
                        }, bulkDeleting ? 'Deleting\u2026' : 'Delete Selected (' + selectedPresetSlugs.length + ')'),
                        createElement('button', {
                          type: 'button',
                          className: 'arp-set-btn',
                          disabled: isBusy,
                          onClick: () => setSelectedPresetSlugs([]),
                        }, 'Clear'),
                      )
                    : null,
                )
              : null,
            err ? createElement('div', { key: 'err', className: 'arp-set-err' }, 'Error: ' + err) : null,
            msg ? createElement('div', { key: 'msg', className: 'arp-set-msg' }, msg) : null,
            presets.length === 0
              ? createElement('div', { key: 'empty-presets', className: 'arp-set-empty' }, presetsLoading ? 'Loading presets\u2026' : 'No presets installed yet \u2014 click "Convert to Presets" above to generate them.')
              : (filteredPresets.length === 0
                  ? createElement('div', { key: 'empty-preset-match', className: 'arp-set-empty' }, 'No presets match your search.')
                  : presetCards),
          ],
    )
  }

  // ---- @-trigger source (Custom Agents) ----
  const atSource = {
    trigger: '@',
    name: 'agent-roster',
    order: 10,
    candidates(_session: unknown, req: any) {
      const query = (req && req.query) ?? ''
      const needle = String(query).toLowerCase().replace(/^@/, '')
      const list = (cachedRoster.agents ?? [])
        .filter((a: AgentSummary) => !needle || a.slug.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle))
        .slice(0, 50)
        .map((a: AgentSummary) => ({
          name: a.slug,
          label: `${a.emoji || '🤖'} ${a.name}`,
          description: a.description || a.usecase || `@${a.slug}`,
          section: 'Custom Agents'
        }))
      if (list.length > 0 || cachedRoster.ready) return Promise.resolve(list)
      return call('getState', sessionCwd()).then((v: any) => {
        if (v && v.agents) cachedRoster = v
        return (cachedRoster.agents ?? [])
          .filter((a: AgentSummary) => !needle || a.slug.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle))
          .slice(0, 50)
          .map((a: AgentSummary) => ({
            name: a.slug,
            label: `${a.emoji || '🤖'} ${a.name}`,
            description: a.description || a.usecase || `@${a.slug}`,
            section: 'Custom Agents'
          }))
      }, () => [])
    },
    warm() {
      void call('getState', sessionCwd()).then((v: any) => { if (v && v.agents) cachedRoster = v }).catch(() => {})
    },
    onPick(pick: any) { return { text: `@${pick.candidate.name} ` } },
  }

  // ---- /-trigger source (Teamwork Slash Commands) ----
  const slashSource = {
    trigger: '/',
    name: 'custom-commands',
    order: 10,
    candidates(_session: unknown, req: any) {
      const query = (req && req.query) ?? ''
      const needle = String(query).toLowerCase().replace(/^\//, '')
      const list = (cachedRoster.commands ?? [])
        .filter((c: CommandSummary) => !needle || c.id.toLowerCase().includes(needle) || (c.description && c.description.toLowerCase().includes(needle)))
        .slice(0, 50)
        .map((c: CommandSummary) => ({
          name: c.id,
          label: `/${c.id}`,
          description: c.description || c.argumentHint || `/${c.id}`,
          section: 'Teamwork Commands'
        }))
      if (list.length > 0 || cachedRoster.ready) return Promise.resolve(list)
      return call('getState', sessionCwd()).then((v: any) => {
        if (v && v.commands) cachedRoster = v
        return (cachedRoster.commands ?? [])
          .filter((c: CommandSummary) => !needle || c.id.toLowerCase().includes(needle) || (c.description && c.description.toLowerCase().includes(needle)))
          .slice(0, 50)
          .map((c: CommandSummary) => ({
            name: c.id,
            label: `/${c.id}`,
            description: c.description || c.argumentHint || `/${c.id}`,
            section: 'Teamwork Commands'
          }))
      }, () => [])
    },
    warm() {
      void call('getState', sessionCwd()).then((v: any) => { if (v && v.commands) cachedRoster = v }).catch(() => {})
    },
    onPick(pick: any) { return { text: `/${pick.candidate.name} ` } },
  }

  // ---- wiring ----
  // settings.section: the Agent Teams configuration page (v0.6.0). Mirror the
  // dsh-agency-agents reference — a settings section that lets the user create
  // teams and assign agents. The slot consumer passes props (incl. close).
  ctx.slots.inject('settings.section', () => ctx.slots.register(
    { name: 'settings.section', id: 'dsh-custom-agents', order: 15, label: () => 'Agent Teams' },
    (props: any) => createElement(TeamsPanel, { ...props }),
  ))
  ctx.slots.inject('conversation.input.left', () => {
    return ctx.slots.register({ name: 'conversation.input.left', id: 'dsh-custom-agents', order: 100 }, () => createElement(RosterPicker))
  })
  const inputTriggers = ctx.get('inputTriggers')
  if (inputTriggers && typeof inputTriggers.registerSource === 'function') {
    ctx.effect(() => {
      const d1 = inputTriggers.registerSource(atSource)
      const d2 = inputTriggers.registerSource(slashSource)
      return () => {
        try { if (typeof d1 === 'function') d1() } catch {}
        try { if (typeof d2 === 'function') d2() } catch {}
      }
    }, 'dsh-custom-agents: @-and-/-triggers')
  }
}
