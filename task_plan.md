# Task Plan: Popup Viewport Clamping, DSH Preset Registration & Teamwork Commands

## Goals
1. Prevent the Agent Roster popup (`.arp-panel`) from being cut off on top by introducing dynamic viewport measurement, available height clamping, and downward auto-flipping when space above is insufficient.
2. Enable DeepSeek Harness to pick up custom agent presets in Settings -> "Agent presets" (under CUSTOM) and in the Mode selector by integrating with the live Cordis `ctx.agentPresets.register(...)` service.
3. Enable command discovery from `.dsh/skills/teamwork/commands` in addition to `.dsh/commands`, making all teamwork slash commands accessible in DSH.
4. Update the Master PRD (`100_master_prd.md`) using `prd-generator` and update the architecture diagram (`architecture.html`) using `archify`.
5. Verify all acceptance gates in `GATES.md` with deterministic automated tests.

---

## Phases & Status

- [x] **Phase 1: Planning, Gating & Diagnostic Analysis** <!-- id: 1 -->
  - Investigate popup clipping mechanism and viewport coordinates on DSH welcome screen.
  - Trace DSH preset registry service (`@deepseek-ai/dsh-agent-preset-registry`) and why static disk files in `.agent-presets/` were ignored.
  - Inspect `.dsh/skills/teamwork/commands` in user workspace.
  - Document findings in `findings.md`, establish acceptance gates in `GATES.md`, and log initial progress.
  - Status: Completed

- [x] **Phase 2: Slash Commands Multi-Directory Discovery** <!-- id: 2 -->
  - Update `src/roster-store.ts` command scanning loop to include `.dsh/skills/teamwork/commands` and `.dsh/commands`.
  - Implement robust command parsing, slug validation, and deduplication (giving `.dsh/commands` precedence).
  - Register all discovered commands with `ctx.commands.register`.
  - Author unit test `test/test-teamwork-commands.mjs`.
  - Status: Completed

- [x] **Phase 3: Cordis Live `agentPresets` Service Registration** <!-- id: 3 -->
  - Update `src/index.ts` to inject `agentPresets`.
  - In `src/roster-store.ts`, integrate with `ctx.agentPresets`:
    - Register active custom agents dynamically as first-class presets using `ctx.agentPresets.register(...)`.
    - Build preset configuration matching DSH's required schema (`id`, `name`, `description`, `order`, `plugins` array with persona and standard tools).
    - Manage registration disposers to cleanly unregister/re-register on roster changes without leaks.
  - Retain disk persistence (`syncPresets`) as backup and file-based export.
  - Author unit test `test/test-agent-presets-registry.mjs`.
  - Status: Completed

- [x] **Phase 4: Client Popup Viewport Clamping & Direction Auto-Flip** <!-- id: 4 -->
  - Update `src/client/index.ts`:
    - In `RosterPicker`, track trigger button position (`getBoundingClientRect()`) on open and window resize/scroll.
    - Measure `spaceAbove = rect.top - 16` and `spaceBelow = window.innerHeight - rect.bottom - 16`.
    - If `spaceAbove < 280` and `spaceBelow > spaceAbove`, flip downward (`top: calc(100% + 8px); bottom: auto`).
    - Clamp `maxHeight` dynamically to available space (e.g. `Math.min(440, Math.max(200, spaceAbove))`).
    - Set CSS fallback: `max-height: min(440px, calc(100vh - 120px))`.
  - Author unit test `test/test-client-popup-clamping.mjs`.
  - Status: Completed

- [x] **Phase 5: Build, Regression & Acceptance Gate Verification** <!-- id: 5 -->
  - Run `pnpm run build` (`tsc --noEmit && tsdown`).
  - Run `pnpm test` (all 21 test suites).
  - Verify G-1 through G-5 in `GATES.md`.
  - Status: Completed

- [x] **Phase 6: PRD & Archify Architecture Update** <!-- id: 6 -->
  - Update `100_master_prd.md` with:
    - User stories & specifications for viewport-aware popup positioning (US-006).
    - Architecture & protocol for Cordis `agentPresets` registration and lifecycle (US-007).
    - Multi-directory command scanning specification (`.dsh/commands` + `.dsh/skills/teamwork/commands`) (US-008).
  - Update `.archify` candidate JSON and re-run `archify finalize` to regenerate `architecture.html`.
  - Update `progress.md` with complete handover documentation.
  - Status: Completed

- [x] **Phase 7: Segmented Navigation, Autocomplete & Concurrency Optimization** <!-- id: 7 -->
  - Fix Cordis un-injected proxy trap in `src/index.ts` and `src/roster-store.ts` via `ctx.reflect?.get('agentPresets')` and `ctx.inject(['agentPresets'], ...)`.
  - Implement segmented drawer tabs `[ 👥 Agents (${count}) ]` and `[ ⌨️ Commands (${count}) ]` in `src/client/index.ts` to surface teamwork commands with 1-click insertion.
  - Eliminate keystroke RPC saturation by caching the roster summary in memory and performing synchronous client filtering on `@` and `/` triggers.
  - Optimize host filesystem traversal with chunked batching (size 32) and in-flight deduplication lock (`activeRefreshPromise`).
  - Restart DSH web service on port 3080 and verify clean zero-warning activation.
  - Update PRD, Architecture, and handover logs.
  - Status: Completed

- [x] **Phase 8: Bulk Presets Deletion, Mark All Checkboxes & Speed Optimization** <!-- id: 8 -->
  - Implement bulk `deletePresets` RPC method in `src/remote-contract.ts` and `src/remote.ts`.
  - In `src/roster-store.ts` and `src/preset-generator.mjs`:
    - Implement instant synchronous registry eviction (`service.definitions.delete`) so DSH UI removes presets immediately.
    - Prevent disposal hang with bounded/non-blocking scope teardown (`Promise.race` with 200ms timeout or background disposal).
    - Batch disk deletion (`deleteAgentPresets`) across workspace and global locations.
    - Accelerate `syncPresets` / overwrite by batching preset registration in concurrent chunks of 16-24 with timeouts.
  - In `src/client/index.ts`:
    - Add master "Mark all" checkbox in the Installed Presets toolbar.
    - Add individual checkboxes to each preset card.
    - Add bulk action toolbar: `Delete Selected (${count})` and `Clear Selection`.
    - Implement optimistic UI updates so deleted presets vanish immediately without endless spinning.
  - Add tests in `test/test-presets-management.mjs` and `test/test-agent-presets-registry.mjs` verifying bulk deletion, instant eviction, and error-resilience.
  - Run `pnpm run build` and `pnpm test`.
  - Verify acceptance gates in `GATES.md`.
  - Update `100_master_prd.md` and `progress.md`.
  - Status: Completed

- [x] **Phase 9: Preset Engine Optimization, Elimination of Redundant Skills & Top Progress Bar** <!-- id: 9 -->
  - Eliminate redundant `skills/` folder and `skills/SKILL.md` from `src/preset-generator.mjs` during preset conversion; update `CORDIS_BASE_TEMPLATE`.
  - Implement lightweight, on-demand lazy preset registration (`_activateLazy`) in `src/roster-store.ts` so DSH never mounts 4,400 idle plugin fibers, eliminating host slowdown.
  - Support chunked preset synchronization with optional `slugs` parameter in `syncPresets`.
  - Build top progress loader bar component (`.arp-progress-box`, `.arp-progress-track`, `.arp-progress-bar`, `.arp-progress-stats`, `.arp-progress-detail`) in `src/client/index.ts`.
  - Implement real-time client-driven chunked progress tracking for conversion, bulk deletion, and single deletion, disabling action buttons while in-flight.
  - Update tests, author acceptance gates G-11, G-12, G-13 in `GATES.md`.
  - Build, run tests, and restart DSH server on port 3080.
  - Update `100_master_prd.md` and `progress.md`.
  - Status: Completed
