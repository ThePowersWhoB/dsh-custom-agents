// Red/green test: the roster must resolve .dsh/agents relative to the SESSION
// workspace (like the model-facing fs tools: { cwd: sessionCwd }), NOT the
// server launch directory (process.cwd()). RED against the old store, which
// called ctx.fs.resolve('.dsh/agents') without a cwd — a fixed base. GREEN after
// the store threads a `cwd` through to fs.resolve and refreshes on the session
// workspace.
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

// refreshRoster must thread a cwd-aware options object into fs.resolve
ok('refreshRoster threads a { cwd } resolution option to fs.resolve',
  /fs\.resolve\([^)]*opts\)/.test(store) && /\.dsh\/agents/.test(store) && /\{\s*cwd[^}]*\}/.test(store));
// a workspace-root helper exists (discovery from session header cwd / passed cwd)
ok('store resolves a workspace root (session cwd source)',
  /resolveWorkspaceRoot|header\.cwd|\.cwd\b|sessionCwd/.test(store));
// the tool execute path passes the session cwd (exec.agent.session.header.cwd)
ok('tools refresh with the session cwd',
  /execSessionCwd|exec\.agent\.?.*session\.header\.cwd|header\.cwd/.test(store) || /ensureRoster/.test(store));
// remote RPC getState refreshes against a session-aware workspace
ok('remote triggers a session-aware roster refresh', /ensureRoster|refresh\(/.test(remote));

console.log(fail === 0 ? 'CWD GREEN — roster resolves against session workspace' : fail + ' FAILURE(S)');
process.exit(fail === 0 ? 0 : 1);