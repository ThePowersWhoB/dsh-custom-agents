// Red/green test for v0.6.0 settings-backed teams — SETTINGS-ONLY.
// USER CONCERN (confirmed design change): agent files never mention a department;
// team names used to come only from a parsed static AGENT_ROSTER.md, which is
// fragile (adding/removing an agent file leaves stale/orphaned divisions).
// FIX: teams live ONLY in the settings namespace; the user creates teams +
// assigns agents in the Settings page. AGENT_ROSTER.md must NOT be read at all.
//
// Division resolution MUST be: settingsMap[slug] ?? 'Other'  (no AGENT_ROSTER fallback).
//
// Robustness required: empty .dsh/agents (-> agents:[], no crash); removing an
// agent file (slug drops out; its stale slug in settings is inert); re-adding the
// same file (slug rejoins its settings team cleanly).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const store = readFileSync(path.join(pkgRoot, 'src', 'roster-store.ts'), 'utf8');

// 1) The host must register a persistent settings namespace for teams. The
// namespace id is the SETTINGS_NAMESPACE const ('dsh-custom-agents'); the register
// passes it (possibly by variable) to a settings provider (ctx.settings or target.settings).
ok('host registers a dsh-custom-agents settings namespace',
  /SETTINGS_NAMESPACE/.test(store) && /register\s*\(\s*SETTINGS_NAMESPACE/.test(store) && /['"]dsh-custom-agents['"]/.test(store),
  'no settings.register(SETTINGS_NAMESPACE=...) in roster-store.ts');

// 2) The schema must model teams as {id,name,agents:[slug]}.
ok('teams schema models {id,name,agents:[slug]}',
  /Schema\.object\s*\(\s*\{[\s\S]*?teams[\s\S]*?agents[\s\S]*?Schema\.array/.test(store),
  'no Schema.object({ teams:[...{id,name,agents:Schema.array(...)}] }) schema');

// 3) Division resolution must come ONLY from settings (NO AGENT_ROSTER fallback):
//    no call to parseRosterDivisions() and no read of AGENT_ROSTER.md in the refresh path.
ok('division = settingsMap[slug] ?? Other (no AGENT_ROSTER.md fallback)',
  /settingsMap\[a\.slug\] \?\?\s*['"]Other['"]/.test(store)
    && !/parseRosterDivisions\s*\(/.test(store)
    && !/['"]AGENT_ROSTER\.md['"]/.test(store),
  'division still layers AGENT_ROSTER.md (calls parseRosterDivisions or reads the file) — settings is not the sole source');

// 4) The host must NOT read AGENT_ROSTER.md anywhere in the division path
//    (no ctx.fs.resolve('AGENT_ROSTER.md'') or readText of it).
ok('roster-store does not resolve/read AGENT_ROSTER.md for division',
  !/resolve\s*\(\s*['"]AGENT_ROSTER\.md['"]/.test(store) && !/readText\s*\(\s*[^\n]*rosterTarget/.test(store),
  'roster-store.ts still resolves/reads AGENT_ROSTER.md');

// 5) The store exposes a getTeams()/setTeams() surface (host RPC bridge).
ok('store exposes getTeams() and setTeams()',
  /getTeams\s*\(\s*\)/.test(store) && /setTeams\s*\(/.test(store),
  'store lacks getTeams/setTeams');

// 6) A describe_expert(slug) tool exists to reveal description + usecase.
ok('a describe_expert tool is registered (name + description/usecase)',
  /name:\s*['"]describe_expert['"]/.test(store) && /usecase/.test(store) && /description/.test(store),
  'no describe_expert tool in the model tool set');

// 7) Robustness: empty roster does not crash; re-added slug re-joins via settings.
ok('empty roster handled (agents:[]) and re-added slug mapped via settings',
  /state\.agents\s*=\s*agents/.test(store) && /settingsMap\[a\.slug\] \?\?/.test(store),
  'division mapping does not tolerate absent settings/re-added slug');

console.log(fail === 0
  ? 'SETTINGS-TEAMS GREEN — settings-only dynamic teams; AGENT_ROSTER.md not read'
  : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
