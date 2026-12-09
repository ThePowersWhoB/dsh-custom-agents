// Red/green test for the "cannot get property 'sessions' without inject" bug.
//
// ROOT CAUSE (verified against the SDK): `sessions` (ISessions) is a CLIENT-ONLY
// service exposed on the host context too, but requesting it without declaring
// it in `inject` throws `cannot get property "sessions" without inject`. On the
// HOST, the only session service is `sessionController`; the model-facing fs
// tools reach the session workspace via `exec.agent.session.header.cwd`. Our
// host `roster-store.ts` called `ctx.sessions` to discover the workspace root
// on the RPC path (which has no exec context), so every getState/refresh threw.
//
// FIX: the host must NOT read `ctx.sessions` at all. The workspace root comes
// only from the caller-provided cwd (the client passes its session cwd; tools
// pass exec.agent.session.header.cwd). RED against the old store (which
// referenced ctx.sessions), GREEN after the store drops that access.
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
const remote = readFileSync(path.join(pkgRoot, 'src', 'remote.ts'), 'utf8');
const contract = readFileSync(path.join(pkgRoot, 'src', 'remote-contract.ts'), 'utf8');

// The host store must NOT ACCESS the client-only `sessions` service: no actual
// property read (e.g. `ctx.sessions.list`) and no `sessions` field on host ctx.
// (Prose mentions in comments are allowed.)
ok('host store never reads ctx.sessions (client-only service)',
  !/sessions\s*\.\s*list\b|=\s*ctx\.sessions|ctx\.sessions\s*\./.test(store) && !/\{\s*sessions\s*\?/.test(store),
  'roster-store.ts still reads a sessions service');

// The workspace root must be derived ONLY from a caller-provided cwd, not from
// a host-side session service that does not exist.
ok('host workspace root comes from a provided cwd, not a sessions service',
  /resolveWorkspaceRoot\(provided/.test(store) && !/const\s+sessions\s*=\s*ctx\.sessions/.test(store),
  'store still probes a sessions.list source');

// The remote RPC methods must accept and forward a cwd so the RPC path takes
// the session workspace from the client (no exec context available on host).
ok('remote RPC methods accept a cwd and forward it to ensureRoster',
  /getState\(\s*cwd|getState\(cwd/.test(remote) && /refresh\(\s*cwd|refresh\(cwd/.test(remote),
  'remote getState/refresh do not accept a cwd');

// The shared contract must declare a cwd parameter on getState/refresh.
ok('shared contract declares a cwd parameter on getState/refresh',
  /jsonParameter\('cwd'\)/.test(contract),
  'remote-contract.ts lacks a cwd parameter descriptor');

console.log(fail === 0 ? 'WORKSPACE GREEN — host resolves workspace from caller cwd, never ctx.sessions' : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);
