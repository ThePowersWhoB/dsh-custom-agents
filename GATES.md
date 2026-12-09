# Acceptance Gates: dsh-custom-agents (Popup Clamping, Preset Registration, Teamwork Commands)

## G-1: Typecheck and Build Clean
- Type: runnable
- Status: passed
- CHECK: pnpm run build
- EXPECT: Exit code 0, dist/lib bundles built without TypeScript or bundling errors
- RESULT: Exit code 0, built lib/client.js (41.36 kB), lib/presets.js (17.38 kB), lib/remote.js (3.68 kB), lib/roster-store-*.js (36.19 kB)

## G-2: Full Regression Test Suite Pass
- Type: runnable
- Status: passed
- CHECK: pnpm test
- EXPECT: All test suites pass (21/21 test suites pass)
- RESULT: 21/21 test suites passed with 0 failures

## G-3: Teamwork Commands Multi-Directory Scanner
- Type: runnable
- Status: passed
- CHECK: node test/test-teamwork-commands.mjs
- EXPECT: TEAMWORK-COMMANDS GREEN (scans both `.dsh/commands` and `.dsh/skills/teamwork/commands`, registers deduplicated command catalog)
- RESULT: PASS: Found 4 commands across .dsh/commands and .dsh/skills/teamwork/commands, TEAMWORK-COMMANDS GREEN

## G-4: Viewport Clamping & Direction Auto-Flip UI Contract
- Type: runnable
- Status: passed
- CHECK: node test/test-client-popup-clamping.mjs
- EXPECT: POPUP-CLAMPING GREEN (verifies inline maxHeight clamping and downward auto-flip when spaceAbove is constrained)
- RESULT: PASS: CSS fallback rules and dynamic getBoundingClientRect clamping verified in src and lib/client.js, POPUP-CLAMPING GREEN

## G-5: Cordis Agent Presets Live Registration
- Type: runnable
- Status: passed
- CHECK: node test/test-agent-presets-registry.mjs
- EXPECT: PRESETS-REGISTRY GREEN (verifies integration with `ctx.agentPresets.register`, disposing on re-scan and surfacing under custom presets)
- RESULT: PASS: Dynamic preset definition matches DSH schema, live registration verified, overwrite without reboot verified, delete unregister verified, PRESETS-REGISTRY GREEN

## G-6: Cordis Reflection & Dynamic Injection Activation (No Proxy Traps)
- Type: runnable
- Status: passed
- CHECK: node test/test-agent-presets-registry.mjs
- EXPECT: Plugin `apply(ctx)` accesses optional `agentPresets` via `ctx.reflect?.get` and `ctx.inject(['agentPresets'], ...)`, never triggering Cordis proxy trap `cannot get property "agentPresets" without inject`.
- RESULT: PASS: apply(ctx) adheres to Cordis injection protocol without throwing, PRESETS-REGISTRY GREEN

## G-7: Segmented Navigation & Instant In-Memory Autocomplete
- Type: runnable
- Status: passed
- CHECK: pnpm run build && node test/test-client-picker.mjs
- EXPECT: Client picker contains segmented tabs `[ Agents ]` and `[ Commands ]`, synchronous in-memory `@` and `/` triggers, and zero keystroke RPC latency.
- RESULT: PASS: lib/client.js contains `.arp-tabs`, `.arp-tab`, dual inputTriggers (`atSource` and `slashSource`), and in-memory candidate filtering.

## G-8: Bulk Presets Deletion & Fast Eviction
- Type: runnable
- Status: passed
- CHECK: node test/test-presets-management.mjs
- EXPECT: `deleteAgentPresets` removes multiple preset folders in parallel; `deletePresets` handles bulk slugs with instant in-memory eviction and clean result message.
- RESULT: PASS: deleteAgentPresets deleted 2 preset folders on disk in parallel with clean result message, PRESETS-MANAGEMENT GREEN

## G-9: Mark All & Multi-Select Checkboxes in Presets UI
- Type: runnable
- Status: passed
- CHECK: pnpm run build && node test/test-client-picker.mjs
- EXPECT: `lib/client.js` includes master "Mark all" / "Select all" checkbox, individual preset checkboxes, bulk action buttons (`Delete Selected`), and optimistic state removal.
- RESULT: PASS: lib/client.js verified for arp-preset-checkbox, arp-preset-toolbar, deletePresets, Mark all, and Delete Selected, PICKER GREEN

## G-10: Non-Blocking Disposal & Fast Batch Overwrite Engine
- Type: runnable
- Status: passed
- CHECK: node test/test-agent-presets-registry.mjs
- EXPECT: Preset unregister and disposal complete in bounded time without hanging the RPC; `syncPresets` processes batch conversions concurrently with per-item timeouts.
- RESULT: PASS: deletePresets bulk unregisters from registry in 0ms, bounded disposal verified, live overwrite verified, PRESETS-REGISTRY GREEN

## G-11: No Redundant Skills Directory or SKILL.md Generation
- Type: runnable
- Status: passed
- CHECK: node test/test-presets-management.mjs
- EXPECT: `syncAllPresets` generates ONLY `preset.yml` and `agent.cordis.yml`. No `skills/` directory is created, and no `skills/SKILL.md` is written. `CORDIS_BASE_TEMPLATE` mounts standard `@deepseek-ai/dsh-skill-filesystem` without custom skill dirs pointing to non-existent preset folders.
- RESULT: PASS: workspace preset.yml and agent.cordis.yml created, skills folder and SKILL.md are NOT created, CORDIS template has no customSkillDirs, PRESETS-MANAGEMENT GREEN

## G-12: Lazy Preset Registration & Zero DSH Host Slowdown
- Type: runnable
- Status: passed
- CHECK: node test/test-agent-presets-registry.mjs
- EXPECT: `restoreDiskPresetsToRegistry` and `syncPresets` register lightweight lazy preset records with on-demand activation (`_activateLazy`). `service.definitions` holds definitions with `generation === undefined` until an agent actually selects that preset in a session. DSH `service.list()` completes in < 5ms for 340+ presets without mounting 4,400 plugin fibers.
- RESULT: PASS: alphaRecord.generation is undefined initially, _activateLazy hook verified, live registration into ctx.agentPresets verified, live overwrite verified, delete unregister verified, PRESETS-REGISTRY GREEN

## G-13: Real-Time Top Progress Bar & Chunked Operations
- Type: runnable
- Status: passed
- CHECK: pnpm run build && node test/test-client-picker.mjs
- EXPECT: `lib/client.js` contains top progress bar components (`.arp-progress-box`, `.arp-progress-track`, `.arp-progress-bar`, `.arp-progress-stats`, `.arp-progress-detail`), chunked real-time updates for conversion and bulk/single deletion, and button-disabling protection while in progress.
- RESULT: PASS: lib/client.js contains arp-progress-box, arp-progress-bar, arp-progress-spinner, arp-progress-stats, arp-progress-detail, chunked conversion & deletion, PICKER GREEN
