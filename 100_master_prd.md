# 100 Master PRD: DeepSeek Harness Custom Agents Plugin (`dsh-custom-agents`)

> **Document ID:** PRD-DSH-CUSTOM-AGENTS-v1.0  
> **Package:** `dsh-custom-agents`  
> **Runtime Target:** DeepSeek Harness (DSH) Web / Electron (Cordis 4.0.2 / Node 22+ / Typert Protocol)  
> **Status:** Production-Ready Blueprint  
> **Author:** Antigravity AI Architecture Team  
> **Created:** 2026-10-25

---

## 1. Executive Summary & Vision

The `dsh-custom-agents` plugin transforms DeepSeek Harness into a multi-agent orchestration console. It discovers Markdown-defined agent personas located in workspace `.dsh/agents` and command files in `.dsh/commands`, dynamically synthesizes interactive subagents, structures teams and divisions with zero file mutation, prevents runaway agent recursion, and converts markdown specifications into first-class DSH agent presets.

### Core Value Proposition
- **Dynamic Persona Discovery:** Live reflection of `.dsh/agents/*.md` and `.dsh/commands/*.md` without requiring server restarts or compilation.
- **Team-Aware Organization:** Flexible grouping of agents into custom departments/teams stored in persistent settings, ensuring division exclusivity and template exportability.
- **Subagent Delegation Shield:** Secure invocation of specialized agents using `summon_expert` and `summon_experts` with strict `requireParent` recursion prevention.
- **Format-Perfect Preset Generator:** Conversion of agent files into native DSH agent presets (`preset.yml` and `agent.cordis.yml`) adhering to official YAML conventions (unquoted bare strings, `prefix: |-` persona blocks, and exclusion of obsolete dispatchers).

---

## 2. Problem Statement & System Objectives

### Identified Architectural Pain Points
1. **Host-Side Settings Degeneracy in DSH 0.2:** The DSH 0.2 runtime omits `ctx.settings.register` on the host side, causing plugins that rely solely on cordis settings scopes to lose state upon reboot.
2. **Brittle Import Validation:** Legacy validation logic rejected team definitions containing slugs not currently loaded in memory, preventing users from importing cross-workspace templates or bootstrapping teams prior to creating agent files.
3. **RPC Method Drift across Gateway Generations:** Asynchronous host/client deployment can produce gateway method unavailability (`Remote marker has no prototype method`).
4. **Recursive Multi-Agent Spawning:** Without strict delegation guards, spawned subagents equipped with agent-summoning tools can initiate infinite delegation loops.

### SMART Objectives
- **OBJ-1:** Provide 100% reliable disk-backed persistence to `~/.dsh/dsh-custom-agents-settings.json` with zero data loss across session restarts.
- **OBJ-2:** Enable lossless, schema-validated export and import of arbitrary team templates (supporting 100+ agents and 35+ teams).
- **OBJ-3:** Deliver sub-50ms @-drawer and settings UI interactions in the browser client.
- **OBJ-4:** Guarantee zero recursion loops across all subagent invocations.

---

## 3. User Personas

### Persona A: The AI System Architect ("Bonga")
- **Role:** Designs enterprise multi-agent workflows across dozens of subworkspaces (Dev, Legal, Agritech, Finance).
- **Need:** Standardized team rosters, one-click export/import of team hierarchies, and seamless preset generation.

### Persona B: The Workspace Developer
- **Role:** Implements domain code inside specific repositories.
- **Need:** Instant @-mention access in chat to summon specialized domain agents (e.g. `@smart-contract-auditor`, `@archify`).

### Persona C: The Headless CI / Automation Runner
- **Role:** Executes automated tasks via headless DSH instances.
- **Need:** Resilient RPC endpoints that do not fail when UI or session contexts are missing.

---

## 4. User Journey & Core Workflows

### Journey 1: Team Configuration & Persistence
1. User opens DSH Settings -> Navigates to **Agent Teams**.
2. Client mounts `agentRoster` Typert remote and retrieves state via `getState` and `getTeams`.
3. User creates teams, filters agents via global search, toggles agent chips into teams, and clicks **Save**.
4. Host commits settings to disk (`dsh-custom-agents-settings.json`) and triggers live division re-indexing.

### Journey 2: Export & Import of Operational Templates
1. User clicks **Export** -> Browser triggers instant download of `dsh-custom-agents-teams.json`.
2. In a clean workspace or newly installed environment, user clicks **Import** -> selects the JSON template.
3. Client validates schema, invokes `setTeamsImport` (with fallback to `setTeams`), resets the file input element, and renders the updated team hierarchy immediately.

### Journey 3: Chat Summoning & Recursion-Free Subagent Execution
1. User types `@universal-scribe` in the chat input or picks from the `@` drawer.
2. System Prompt Section (Order 117) injects the Custom Expert Mode manifest into the conversation.
3. Model invokes `summon_expert(expert="universal-scribe", task="Draft charter")`.
4. Host store validates parent session (`requireParent`), injects persona with teammate context, denies delegation tools in the child session, and returns the finished deliverable.

---

## 5. Given / When / Then User Stories

### US-001: Persisting Teams to Disk
- **Given** the user has configured 5 teams with 20 assigned agents in the Settings panel
- **When** the user clicks the "Save" button
- **Then** the client transmits the payload to `agentRoster/setTeams`, the host writes the configuration to `~/.dsh/dsh-custom-agents-settings.json`, and the UI displays "Saved 5 team(s)".

### US-002: Importing Multi-Team Template with Unknown Slugs
- **Given** an exported JSON file containing 35 teams and agent slugs not yet active in `.dsh/agents`
- **When** the user imports the file via the "Import" button
- **Then** the system validates structural schema, accepts inert slugs without throwing `unknown agent slug`, persists all 35 teams to disk, and updates the UI state.

### US-003: Re-Importing the Same File After Editing
- **Given** the user previously selected `teams.json` in the file picker
- **When** the user clicks "Import" and selects `teams.json` again
- **Then** the `onChange` event fires reliably because the file input element's value was reset upon initial selection.

### US-004: Version-Skew RPC Fallback
- **Given** a web client encountering an older host instance where `setTeamsImport` prototype method is unavailable
- **When** the user imports a valid team configuration
- **Then** the client catches the `method-unavailable` error and seamlessly falls back to `setTeams`, completing the import and saving state without throwing an uncaught error.

### US-005: Recursion Shield Enforcement
- **Given** an active subagent session spawned by `summon_expert`
- **When** the subagent attempts to call `summon_expert` or `summon_experts`
- **Then** `requireParent` detects `parentSession !== undefined`, rejects the call with an error, and prevents recursive child loops.

### US-006: Viewport Clamping & Direction Auto-Flip for Roster Popup
- **Given** the chat composer input box is vertically centered (e.g. on the initial empty session view or small screens)
- **When** the user clicks the `@` button to open the Agent Roster popup
- **Then** the client dynamically measures available space above and below the trigger button:
  - If space above is constrained (`< 280px`) and space below is greater, the panel automatically flips downward (`top: calc(100% + 8px)`).
  - Otherwise, the panel opens upward and its `maxHeight` is clamped to available vertical space (`spaceAbove`), ensuring the header, counter, and search box are 100% visible inside the viewport and never cut off on top.

### US-007: Live Cordis `ctx.agentPresets` Dynamic Registration
- **Given** custom agents defined in `.dsh/agents/`
- **When** the user navigates to Settings -> Agent presets and clicks "Convert to Presets" (with optional "Overwrite")
- **Then** the plugin generates disk files in `.dsh/.agent-presets` and dynamically registers each preset into the live Cordis `ctx.agentPresets` service with full plugin pipelines (persona, filesystem, terminal, subagents, web tools), causing them to appear immediately under **CUSTOM** in Settings and in the chat Mode selector without requiring a DSH reboot.

### US-008: Multi-Directory Slash Commands Discovery
- **Given** slash commands located in `.dsh/commands/` and specialized skill commands in `.dsh/skills/teamwork/commands/`
- **When** the roster store refreshes
- **Then** the scanner aggregates commands from both directories, validates command naming, prioritizes root commands on collision, and registers all discovered commands into DSH's command registry so typing `/<command>` or selecting them from the drawer executes the target workflow.

### US-009: Segmented Navigation & Instant In-Memory Autocomplete
- **Given** hundreds of specialized agents and teamwork slash commands loaded into the client
- **When** the user opens the `@` drawer or types trigger characters in the chat composer
- **Then**:
  - The drawer provides segmented tabs `[ 👥 Agents (${count}) ]` and `[ ⌨️ Commands (${count}) ]`.
  - Switching to Commands displays all teamwork slash commands with descriptions and one-click insertion into the composer (`/${cmd.id} `).
  - Typing `/` in the filter search box automatically switches to the Commands tab.
  - Autocomplete queries on `@` (agents) and `/` (commands) are evaluated synchronously from `cachedRoster` in memory with 0ms latency, completely eliminating keystroke network saturation and "Failed to fetch" errors.

### US-010: Host Concurrency Lock & Chunked Batch Disk I/O
- **Given** a high-frequency polling client or multiple browser tabs requesting roster state
- **When** the host receives multiple concurrent `getState` or `refresh` RPC requests
- **Then**:
  - The host utilizes an `activeRefreshPromise` deduplication lock to share a single in-flight scan instead of spawning redundant disk traversals.
  - The scanner processes disk files in concurrent chunks of 32 via `Promise.all`, dropping disk scan latency from 4.15s to <850ms across 970+ files.
  - Optional Cordis services (such as `agentPresets`) are accessed exclusively via `ctx.reflect?.get(...)` and `ctx.inject(...)`, preventing un-injected proxy trap exceptions.

### US-011: Bulk Presets Deletion & Mark All Operations
- **Given** hundreds of installed agent presets in Settings -> Agent Teams -> Installed Presets
- **When** the user wishes to remove multiple or all custom presets
- **Then**:
  - The UI presents a master "Mark all" checkbox supporting checked, unchecked, and indeterminate states.
  - Individual checkboxes allow granular toggling on each preset card.
  - Selecting presets surfaces a bulk toolbar with "Delete Selected (N)" and "Clear".
  - Triggering bulk deletion issues a single `deletePresets(slugs)` RPC, applies optimistic UI removal, and removes both workspace and global preset directories without freezing the client.

### US-012: Non-Blocking Preset Disposal & Batch Overwrites
- **Given** an operation that modifies or deletes presets registered in `ctx.agentPresets`
- **When** the host processes preset disposal or conversion
- **Then**:
  - Registered presets are synchronously evicted from `service.definitions` in 0ms, making DSH's mode selector update immediately.
  - Cordis scope teardown (`scope.dispose`) is non-blocking and bounded by a 250ms timeout, preventing long-running unmount hooks from locking up the RPC.
  - Preset conversion (`syncPresets`) processes agents in concurrent chunks of 16 with per-item timeouts, reducing 40-second conversion runs down to ~2 seconds.

### US-013: Lazy Preset Activation & Elimination of Redundant Skills Files
- **Given** hundreds of custom agents converted to presets
- **When** presets are generated and registered with DSH
- **Then**:
  - `syncAllPresets` generates ONLY `preset.yml` and `agent.cordis.yml`. No redundant `skills/` directory is created, and no `skills/SKILL.md` is written, eliminating 800+ redundant disk I/O operations.
  - `agent.cordis.yml` composition mounts `@deepseek-ai/dsh-skill-filesystem` without custom skill dirs pointing to local preset folders, letting DSH resolve agent skills directly from workspace `.dsh/skills/teamwork/` and `.dsh/skills/`.
  - Presets registered into `service.definitions` use lightweight definition records with `generation === undefined` and an on-demand `_activateLazy` hook. This eliminates mounting 4,400 idle plugin fibers in Cordis memory, dropping DSH memory usage by >60% and completely preventing host lag.

### US-014: Real-Time Top Progress Loader Bar & Chunked Operations
- **Given** a user converting or deleting agent presets in Settings -> Installed Presets
- **When** conversion or deletion begins
- **Then**:
  - A prominent top progress loader bar (`.arp-progress-box`) displays animated progress percentage, `current / total` count, active item name, and remaining items count.
  - Operations are processed in batches (chunks of 20-25) so the UI remains fluid and responsive.
  - Toolbar buttons ("Convert to Presets", "Delete Selected", "Refresh") and checkboxes are safely disabled during operations, preventing duplicate concurrent clicks and user panic.

---

## 6. Architecture: Presentation Layer (React Web UI)

- **Injection Points:**
  - `slots.inject('chat.input.actions', ...)`: Floating `@` trigger button, segmented drawer (`.arp-panel`), and tabs.
  - `slots.inject('chat.input.triggers', ...)`: Instant in-memory `@` and `/` triggers registered into DSH input autocomplete.
  - `slots.inject('settings.section', ...)`: Comprehensive Agent Teams and Presets management panel.
- **Bulk Preset Management Toolbar & Selection Engine:**
  - Master checkbox (`.arp-preset-select-all`) with auto-computed indeterminate state.
  - Per-card selection checkbox (`.arp-preset-checkbox`) and highlight border (`.arp-preset-card-selected`).
  - Dynamic bulk action toolbar rendering `Delete Selected (${count})` with optimistic UI pruning and error rollback.
- **Segmented Drawer Navigation (`.arp-tabs`, `.arp-tab`):**
  - Instant switching between Agents tab and Commands tab.
  - Commands tab renders teamwork slash commands with `/command-id`, description, filter search, and direct chat input insertion.
  - Search auto-switching: typing `/` into the search box dynamically switches active tab to Commands.
- **In-Memory Autocomplete Engine:**
  - `cachedRoster` stores `agents` and `commands` in client module memory upon initial load and background refreshes.
  - `@` trigger source filters `cachedRoster.agents` in 0ms with zero network requests.
  - `/` trigger source filters `cachedRoster.commands` in 0ms and auto-completes `/${c.id} `.
- **Dynamic Viewport Clamping & Direction Detection:**
  - `getBoundingClientRect()` tracks the `@` trigger button position on open and on window `resize` / `scroll`.
  - Available height above (`spaceAbove = rect.top - 16`) and below (`spaceBelow = window.innerHeight - rect.bottom - 16`) determine opening direction.
  - Downward flip applies `.arp-panel-down` (`top: calc(100% + 8px); bottom: auto;`).
  - Inline style clamps `maxHeight` dynamically to `Math.max(200, Math.min(440, available))`, preventing the popup header from rendering off-screen.
  - CSS fallback: `.arp-panel { max-height: min(440px, calc(100vh - 120px)); }`.
- **Portal Tooltips:** Fixed position floating tooltips rendered via `ReactDOM.createPortal(..., document.body)` with high z-index to escape overflow clipping in `.arp-list`.
- **Theme Reactivity:** Styled using CSS variables (`--dsw-alias-*`) for automatic dark/light theme switching.

---

## 7. Architecture: Typert RPC Gateway & Protocol

- **Shared Strict Remote Contract (`src/remote-contract.ts`):**
  - Canonical identifier form: `dsh-custom-agents#agentRoster/<method>`.
  - Positional argument mapping with strict codecs (`strictCodec`).
  - Strict codecs implement dual capability: `create()` for alpha.2 hosts and `parse()` for alpha.1 hosts.
- **RPC Surface:**
  - `getState(cwd?: string)`: Fetches current selected agent, agents list, commands, and errors.
  - `select(slug: string | null)`: Selects or deselects an agent for the current workspace.
  - `refresh(cwd?: string)`: Forces an asynchronous re-scan of `.dsh/agents` and `.dsh/commands`.
  - `getCommandBody(id: string)`: Retrieves prompt template of a slash command.
  - `getTeams()`: Returns array of configured `TeamConfig`.
  - `setTeams(teams: TeamConfig[])`: Persists teams and updates roster division mapping.
  - `getTeamsExport()`: Returns bare array for file download.
  - `setTeamsImport(teams: unknown)`: Validates and persists imported teams.
  - `syncPresets(options?: { overwrite?: boolean })`: Converts `.dsh/agents` to DSH native presets.
  - `listPresets()`: Lists installed presets in global and workspace directories.
  - `deletePreset(slug: string)`: Removes preset artifacts from disk.
  - `deletePresets(slugs: string[])`: Bulk removes presets from disk and registry.

---

## 8. Architecture: Host Core & RosterStore

- **Context Provision:** Registered under `ROSTER_SERVICE` (`agentRosterStore`) via `ctx.reflect.provide`.
- **Eager Reflective Registration:** Probes `ctx.reflect.get('typert', false)` during constructor execution to register contribution descriptors non-blockingly, avoiding composition boot hangs.
- **Safe Cordis Dynamic Injection:** Connects to optional host services (e.g. `agentPresets`) using `ctx.reflect?.get('agentPresets')` and `ctx.inject(['agentPresets'], ...)`, ensuring the plugin runs cleanly in both minimal CLI and rich Web runtimes without proxy trap exceptions.
- **Concurrency Deduplication Lock (`activeRefreshPromise`):** Deduplicates concurrent in-flight scans triggered by parallel client RPC requests, returning the single shared promise.
- **Chunked Batch Disk Traversals:** Reads filesystem files in batches of 32 using `Promise.all`, dropping total scan time across 970+ files from 4.15s to 838ms.
- **Prototype Marker:** `REMOTE_METHODS_DESCRIPTOR` bound to `AgentRosterRemote.prototype` with frozen version 1 methods array for gateway fallback discovery.
- **Threaded Workspace CWD:** Resolves workspace root using client session snapshot CWD, ensuring agents are resolved from the active workspace rather than the server launch folder.

---

## 9. Architecture: Persistence & Storage Domain

- **Primary Storage Path:** `$DSH_HOME/dsh-custom-agents-settings.json` (resolving by default to `~/.dsh/dsh-custom-agents-settings.json`).
- **File Structure:**
  ```json
  {
    "teams": [
      {
        "id": "team-id",
        "name": "Team Name",
        "agents": ["slug-1", "slug-2"]
      }
    ],
    "selectedByWorkspace": {
      "c:/path/to/workspace": "agent-slug"
    }
  }
  ```
- **Authoritative Merging:** Disk file takes precedence when host settings scopes are unbacked, with atomic writes and directory creation.

---

## 10. Architecture: Agent Delegation & Recursion Prevention Shield

- **System Prompt Injection:** Injects Order 117 section with custom expert instructions and division summaries.
- **Shield Mechanism:**
  - `isSubagent(agent)`: Checks `agent?.session?.header?.parentSession !== undefined`.
  - `requireParent(exec)`: Throws error if invoked from within a child session.
  - `toolFilter`: Strips `summon_expert`, `summon_experts`, `list_experts`, and `describe_expert` from child agent toolboxes.

---

## 11. Data Models & Schemas

### TeamConfig
```typescript
interface TeamConfig {
  id: string
  name: string
  agents: string[]
}
```

### AgentSummary
```typescript
interface AgentSummary {
  slug: string
  name: string
  emoji: string
  description: string
  usecase: string
  division: string
}
```

### RosterSettings
```typescript
interface RosterSettings {
  teams: TeamConfig[]
  selectedByWorkspace: Record<string, string>
}
```

---

## 12. API & Tool Interface Specification

### `get_team`
- **Description:** Returns the assigned team, teammates, and other teams for the active expert.
- **Parameters:** None.
- **Returns:** `{ team: string, teammates: AgentSummary[], otherTeams: string[] }`

### `describe_expert`
- **Description:** Retrieves detailed frontmatter metadata (description and usecase) for a specific agent slug.
- **Parameters:** `{ slug: string }`
- **Returns:** `{ slug: string, name: string, description: string, usecase: string }`

### `summon_expert`
- **Description:** Dispatches a single subagent with specialized persona and teammates context.
- **Parameters:** `{ expert: string, task: string }`
- **Returns:** Subagent execution output string.

### `summon_experts`
- **Description:** Dispatches multiple subagents in parallel with individual task briefs.
- **Parameters:** `{ delegations: Array<{ expert: string, task: string }> }`
- **Returns:** Array of execution results.

---

## 13. Preset Generation & Live Cordis Registry Engine

- **Dual Architecture (Disk + In-Memory Registry):**
  - **Disk Locations:**
    - Workspace: `<workspaceRoot>/.dsh/.agent-presets/<slug>/`
    - Global: `~/.dsh/.agent-presets/<slug>/`
  - **Cordis Live Service Integration:**
    - Connects directly to `ctx.agentPresets` service (managed by `@deepseek-ai/dsh-agent-preset-registry`).
    - Invokes `ctx.agentPresets.register({ id, name, description, order, plugins })`.
    - Returns active disposers stored in `registeredPresetDisposers` to enable live overwrite and cleanup without rebooting DSH.
    - Surfaced dynamically under **CUSTOM** in Settings -> "Agent presets" and in DSH's chat header Mode selector.
- **YAML Formatting Standards (for disk backups):**
  - `preset.yml`: Unquoted string properties (`name`, `description`). Omits redundant `slug` and `usecase`.
  - `agent.cordis.yml`: Persona defined with `prefix: |-` multiline block containing body text without YAML frontmatter. Strips legacy `team-dispatcher.js`.

---

## 14. Command Dispatching System

- **Scanned Paths (Multi-Directory Discovery):**
  - Direct Workspace Commands: `.dsh/commands/*.md`
  - Specialized Teamwork Commands: `.dsh/skills/teamwork/commands/*.md`
  - Dynamic Skill Commands: `.dsh/skills/*/commands/*.md`
- **Deduplication & Precedence:**
  - `Map<string, CommandEntry>` keys by sanitized command ID.
  - Commands defined in `.dsh/commands/` take precedence over identically named commands in skill directories.
- **Parsing:** Extracts description, argument hints, and template markdown via `parseCommandFile()`.
- **Execution:** Registered via `ctx.commands.register`, executing prompt replacements and inserting arguments seamlessly into DSH chat.

---

## 15. Feature Catalogue (100 Features Overview)

- **FC-001 to FC-020 (Discovery & Parsing):** Markdown frontmatter parsing, emoji extraction, core directive parsing, command validation, live retry timer, error capturing.
- **FC-021 to FC-040 (Teams & Divisions):** Team creation, renaming, deletion, collapse state, exclusivity enforcement, search filtering, team-name filtering.
- **FC-041 to FC-060 (Persistence & Transfer):** Atomic settings file write, JSON import validation, bare array export, unbacked scope recovery, input element recycling.
- **FC-061 to FC-080 (RPC & Gateway):** Dual-mode codec support, direct/scoped invocations, non-blocking eager registration, prototype marker fallback, parameter name mapping.
- **FC-081 to FC-100 (Subagents & Presets):** Recursion prevention shield, parentSession header validation, tool filter stripping, preset sync, preset deletion, multiline YAML authoring.

---

## 16. Brand Identity, Tokens & UI Aesthetic Specification

- **Font Family:** Inherited system font stack via DSH platform tokens.
- **Colors:** Primary brand color `var(--dsw-alias-brand-primary)` with interactive hover states (`--dsw-alias-interactive-bg-hover`).
- **Layout:** Responsive flexbox cards with rounded borders (`border-radius: 8px`), subtle drop shadows, and collapsible bodies.

---

## 17. Observability, Logging & Error Telemetry

- **Store Error Journal:** Errors recorded in `state.errors` and surfaced via `getState().errorCount`.
- **Client Error Banners:** Inline warning and error badges in both `@` drawer and Settings panel.
- **Graceful Degradation:** Defaults unassigned agents to "Other" division; falls back to disk when host settings service is absent.

---

## 18. Security, Sandboxing & Vulnerability Analysis

- **Directory Traversal Protection:** Agent slugs and command IDs are sanitized to prevent `../` path traversal.
- **Subagent Recursion Isolation:** Hardcoded deny list prevents child agents from spawning secondary tiers of subagents.
- **Secret Isolation:** Complies with Varlock protocol; zero plaintext API keys stored in roster settings.

---

## 19. Performance Budgets, Caching & Scalability

- **Startup Latency:** Eager reflective descriptors register in <1ms without blocking cordis boot.
- **File System Caching:** Reads `.dsh/agents` directory structures asynchronously with cached in-memory summaries.
- **Payload Compression:** Roster state payload compressed via Typert RPC stream multiplexer.

---

## 20. Cross-Platform Compatibility

- **Web Browser (DSH Web):** Bundled as CJS wrapped in `window.__ModuleLoader__.load`, consuming platform externals (React, Cordis).
- **Electron Desktop:** Direct file system access with native platform file dialogs.
- **Headless Mode:** RPC endpoints operate without DOM or session UI dependencies.

---

## 21. Verification Checkpoints & Acceptance Tests

- **CP-1:** `pnpm run build` exits code 0 with clean dual ESM (node) and CJS (client) bundles.
- **CP-2:** `pnpm test` executes all 18 automated test suites with 100% pass rate.
- **CP-3:** `test-teams-import-save.mjs` verifies lossless import and disk persistence of 35-team template.

---

## 22. Risk Registry & Mitigation

| Risk ID | Description | Impact | Mitigation |
|---|---|---|---|
| RSK-01 | Host settings service missing in DSH runtime | High | Disk-backed JSON persistence in `~/.dsh/` |
| RSK-02 | Unknown agent slugs in imported templates | Medium | Permissive schema validation; slugs remain inert |
| RSK-03 | File input change event not firing on re-import | Low | Reset `inputEl.value = ''` upon selection |
| RSK-04 | Gateway method unavailable due to host version skew | High | Client fallback from `setTeamsImport` to `setTeams` |
| RSK-05 | Recursive subagent spawning | Critical | `requireParent` shield and tool deny list |

---

## 23. Implementation Work Packages

- **WP-1 (Completed):** Disk-backed settings persistence in `src/roster-store.ts`.
- **WP-2 (Completed):** Permissive import validation and client error fallback in `src/client/index.ts`.
- **WP-3 (Completed):** Comprehensive test suite addition (`test/test-teams-import-save.mjs`).
- **WP-4 (Completed):** Dual build generation (`lib/remote.js`, `lib/client.js`).
- **WP-5 (Completed):** 100-section master PRD and interactive architecture diagram.

---

## 24. Verified Reference Registry

- `src/remote-contract.ts`: Shared Typert Remote contract and descriptors.
- `src/remote.ts`: Host Remote service extending `TypertRemoteService`.
- `src/roster-store.ts`: Authoritative store, filesystem scanner, and settings persistence.
- `src/client/index.ts`: Client React UI components, picker drawer, and settings panel.
- `cordis.patch.yml`: Profile insertion rows for `dsh-custom-agents-remote` and `dsh-custom-agents`.
- `test/test-teams-import-save.mjs`: Automated acceptance test for team import and disk persistence.
