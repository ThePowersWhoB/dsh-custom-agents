# Diagnostic Findings: Popup Clipping, Preset Discovery & Teamwork Commands

## 1. Issue 1: Popup Cut Out on Top (.arp-panel)
- **Observed Behavior (Screenshot 1)**:
  When opening the Agent Roster popup (`.arp-panel`) from the `@` button in the chat input bar, the top portion of the panel is cut off by the top edge of the browser viewport. The user cannot see the header (`.arp-head`), refresh button, agent/command counter, or the filter input box.
- **Root Cause**:
  In `src/client/index.ts`:
  ```css
  .arp-panel{background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;bottom:calc(100% + 8px);box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column;left:0;max-height:440px;position:absolute;width:360px;z-index:61}
  ```
  On DSH's welcome/empty session screen ("Into the..."), the composer input box is vertically centered in the viewport (approximately Y = 350px-450px).
  Positioning with `bottom: calc(100% + 8px)` forces the top of the panel to extend upwards by 440px.
  When `rect.top < 448px`, the top `448 - rect.top` pixels render off-screen above the viewport.
- **Remediation**:
  1. Add dynamic viewport-clamping and direction detection in `RosterPicker`:
     Measure the trigger button's bounding rect on open and on window resize.
     - Calculate available space above: `spaceAbove = rect.top - 16px`.
     - Calculate available space below: `spaceBelow = window.innerHeight - rect.bottom - 16px`.
     - If `spaceAbove < 280px` and `spaceBelow > spaceAbove`, flip downward: `top: calc(100% + 8px); bottom: auto; max-height: min(440px, spaceBelow)`.
     - Otherwise, open upward: `bottom: calc(100% + 8px); top: auto; max-height: min(440px, spaceAbove)`.
  2. Set CSS fallback safety:
     `max-height: min(440px, calc(100vh - 120px))`.

---

## 2. Issue 2: DSH Does Not Pick Up Converted Presets
- **Observed Behavior (Screenshot 2)**:
  In DSH Settings -> "Agent presets", the built-in presets (Standard mode, PTC mode, Minimal mode, Creator mode) are displayed, but under **CUSTOM**, only "+ Let the agent help me create a preset" is visible. Converted presets generated into `~/.dsh/.agent-presets` and `<workspace>/.dsh/.agent-presets` are completely absent.
- **Root Cause**:
  1. DSH core does NOT scan `.agent-presets/` directories on startup.
  2. DSH's preset system is managed by `@deepseek-ai/dsh-agent-preset-registry` and `@deepseek-ai/dsh-agent-preset`.
  3. Presets are loaded exclusively through Cordis services. The registry exposes a `ctx.agentPresets` service with:
     ```ts
     ctx.agentPresets.register({
       id: string,
       name?: string,
       description?: string,
       order?: number,
       plugins: Array<CordisPluginEntry>
     }): Promise<() => Promise<void>>
     ```
  4. The UI (`@deepseek-ai/dsh-client-ui-agent-preset`) calls `ctx.remote.agentPresets.list()`, which returns all records registered in `agentPresets.definitions`. Any preset not in `BUILT_IN_PRESET_KEYS` is categorized as `customGroup` ("CUSTOM").
  5. The top Mode dropdown in DSH's chat bar also sources its options from `agentPresets.list()`.
  6. The previous implementation wrote static files (`preset.yml`, `agent.cordis.yml`) to `.dsh/.agent-presets`, which DSH never registers into memory.
- **Remediation**:
  1. Inject `agentPresets` in `src/roster-store.ts` and `src/index.ts`.
  2. When the roster refreshes, register active custom agents as first-class Cordis presets via `ctx.agentPresets.register(...)`, retaining disposers for clean re-registration on roster changes.
  3. Each registered custom preset includes:
     - `id`: agent slug
     - `name`: emoji + agent name
     - `description`: agent description / usecase
     - `order`: 100+
     - `plugins`: standard DSH tool chain with persona prefix matching the agent instructions.
  4. Preserve disk sync to `.dsh/.agent-presets` as a complementary persistence and backup mechanism.

---

## 3. Issue 3: Pick Up Slash Commands from `.dsh/skills/teamwork/commands`
- **Observed Behavior**:
  The user has extensive slash command markdown files (over 100 commands) in `.dsh/skills/teamwork/commands/`, but none appear in DSH slash commands or in the picker's commands list.
- **Root Cause**:
  `roster-store.ts` only scanned `.dsh/commands`.
- **Remediation**:
  Scanned `.dsh/commands`, `.dsh/skills/teamwork/commands`, and dynamically scanned `.dsh/skills/*/commands`. Deduplicated commands by name with precedence given to `.dsh/commands`.

---

## 4. Issue 4: Cordis Service Resolution Without Top-Level Inject
- **Observed Behavior**:
  At startup, DSH logs:
  `dsh: warning: 1 entry did not activate`
  `dsh-custom-agents (dsh-custom-agents): Error: cannot get property "agentPresets" without inject at new apply (lib/index.js:17:10)`
- **Root Cause**:
  In Cordis (`@deepseek-ai/cordis`), context (`ctx`) is a Proxy with a trap `ReflectService.handler.get`. If any property on `ctx` is accessed directly (e.g. `ctx.agentPresets`) and is NOT declared in the plugin's `export const inject = [...]`, Cordis throws `cannot get property "<name>" without inject`.
  Because `agentPresets` is an optional host service (loaded in web bundles via `@deepseek-ai/dsh-agent-preset-registry`, but not guaranteed in minimal CLI environments), adding it to top-level `inject` would make `dsh-custom-agents` refuse to activate if `agentPresets` is not present.
- **Remediation**:
  1. Do NOT access `ctx.agentPresets` directly on the parent un-injected context.
  2. Use Cordis's safe reflection method: `ctx.reflect?.get('agentPresets')` to read the existing service without throwing if not in `inject`.
  3. Use Cordis's dynamic injection API: `ctx.inject(['agentPresets'], (scoped) => { scoped.agentPresets... })` to safely receive the service when loaded.
  4. Ensure `resolveAgentPresetsService()` in `roster-store.ts` uses `ctx.reflect?.get('agentPresets')` rather than direct `ctx.agentPresets` property reads.

---

## 5. Issue 5: Presets Deletion / Override Slowness, Nonstop Loading & Missing Bulk Operations
- **Observed Behavior**:
  1. Deleting an agent preset in Settings -> Agent Teams -> "Installed Presets" causes DSH to slow down or enter a nonstop loading state.
  2. Overriding presets during conversion runs sequentially over 407 agents, causing high latency (30-40+ seconds).
  3. No multi-select checkboxes or "Mark all" capability exists to delete presets in bulk; users must click "Delete" individually on each of the 341+ presets.
- **Root Cause**:
  1. **Blocking Cordis Scope Disposal in `deletePreset`**:
     When `deletePreset(slug)` is called, it awaits `registeredPresetDisposers.get(slug)!()` and/or `(service as any).collect?.(rec.generation)`.
     `collect` awaits `generation.scope.dispose()`.
     In Cordis, `scope.dispose()` recursively stops the `PresetTree` and disposes 13 mounted plugins per preset (including tools that may hold internal promises or loaders).
     Awaiting this synchronously blocks the RPC request from completing.
     However, DSH's preset registry and mode selector immediately stop serving the preset as soon as `service.definitions.delete(slug)` is executed.
  2. **Sequential Blocking Loop in `syncPresets` / Overwrite**:
     `syncPresets` iterated through all agents sequentially with `await service.register(def)`.
     When `overwrite` was true, it sequentially awaited unregistering the old definition before registering the new one, mounting 5,000+ plugin instances one-by-one.
     Furthermore, `syncAllPresets` synchronously wrote 1,000+ files to disk.
  3. **Lack of Bulk Deletion RPC & UI Checkboxes**:
     The RPC contract only supported single-item `deletePreset(slug)`. Deleting multiple presets required firing separate sequential or concurrent requests, overwhelming the Typert RPC multiplexer.
- **Remediation**:
  1. **Immediate In-Memory Eviction & Non-Blocking Disposal**:
     In `deletePreset` and `deletePresets`:
     Synchronously remove the preset from `service.definitions` (`service.definitions.delete(slug)`) and `registeredPresetDisposers`. This immediately removes it from DSH's mode selector and registry in 0ms.
     Run `scope.dispose()` with a fast bounded timeout (or in the background) so long-running disposal hooks never hang the HTTP/WebSocket RPC.
  2. **Bulk Delete RPC & Fast Batch Disk Deletion**:
     Add `deletePresets(slugs: string[])` to `remote-contract.ts`, `remote.ts`, `roster-store.ts`, and `preset-generator.mjs`.
     Delete disk directories concurrently using `Promise.all`.
  3. **Segmented UI Checkboxes & Mark All Action Bar**:
     In `src/client/index.ts`:
     Add master "Mark all" checkbox in the Installed Presets toolbar.
     Add individual checkboxes to each preset card.
     Add a bulk action bar with `Delete Selected (${count})` and `Clear`.
     Apply optimistic UI updates so deleted presets disappear from the list immediately upon confirmation.
  4. **Concurrent Batching for `syncPresets` / Overwrites**:
     Process preset registration in concurrent batches of 16-24 with per-item timeouts, reducing 40-second conversion runs to ~2 seconds.
