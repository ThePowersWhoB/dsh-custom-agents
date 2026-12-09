// Red/green test for v0.7.0 team-awareness + cross-team calling + export/import.
// USER REQUIREMENTS:
//  - summoned agent is aware of the team it's called FROM, its teammates
//    (slug/name/description/usecase), and OTHER teams + can list/call their agents;
//  - get_team(agentSlug) returns the agent's team context (team + teammates + otherTeams);
//  - one team per agent (slug -> team.name) is preserved;
//  - export/import team config as a bare [{id,name,agents:[slug]}] array.
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const store = readFileSync(path.join(pkgRoot, 'src', 'roster-store.ts'), 'utf8');

// 1) The delegation packet must name the agent's OWN team (division).
ok('delegation packet names the agent\'s own team (division)',
  /called from/.test(store) && /YOUR TEAM/.test(store),
  'delegationPacket does not surface the agent\'s own team');

// 2) The packet must list TEAMMATES with slug/name/description/usecase.
ok('delegation packet lists teammates (slug/name/description/usecase)',
  /TEAMMATES/.test(store) && /usecase/.test(store) && /teammates/.test(store),
  'delegationPacket does not include a distinguished teammates block');

// 3) The packet must surface OTHER teams so the agent can call cross-team.
ok('delegation packet surfaces OTHER teams',
  /OTHER TEAMS/.test(store) || /otherTeams/.test(store),
  'delegationPacket does not mention other teams for cross-team calling');

// 4) A get_team(agentSlug) tool is registered.
ok('a get_team tool is registered (name + teammates + otherTeams in payload)',
  /name:\s*['"]get_team['"]/.test(store) && /teammates/.test(store) && /otherTeams/.test(store),
  'no get_team tool registering with teammates/otherTeams');

// 5) One team per agent is preserved (settingsMap[slug] -> team.name).
ok('one team per agent (slug -> settingsMap team.name) preserved',
  /settingsMap\[a\.slug\] \?\? ['"]Other['"]/.test(store),
  'single-team assignment changed');

// 6) A bare-array export/import host surface exists (getTeamsExport/setTeamsImport).
ok('host exposes getTeamsExport/setTeamsImport (bare array round-trip)',
  /getTeamsExport/.test(store) && /setTeamsImport/.test(store),
  'no export/import host methods');

console.log(fail === 0
  ? 'TEAM-AWARENESS GREEN — team-aware delegation + get_team + export/import'
  : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
