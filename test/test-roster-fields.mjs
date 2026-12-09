// Red/green test: agent description and usecase come from the YAML frontmatter
// `description:`/`usecase:` fields (empty when absent/blank), NOT from body regexes
// (`Your mission is…`, `- **Process Awareness**:…`). The body regexes scrape the
// wrong text for many agents (e.g. parseDesc="to design and govern institutional
// curricula", parseUse=<whole body paragraph>).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let fail = 0;
const ok = (label, cond, detail) => {
  console.log((cond ? '  PASS  ' : '  FAIL  ') + label + (cond || !detail ? '' : ' — ' + detail));
  if (!cond) fail++;
};

const ws = 'C:/Users/nomvu/OneDrive/Desktop/ecomach/global-workspace';
const agentsDir = path.join(ws, '.dsh', 'agents');
const parsePath = path.join(pkgRoot, 'src', 'parse.mjs');
if (!existsSync(parsePath)) { ok('parse.mjs exists', false); console.log(fail + ' FAILURE(S)'); process.exit(1); }
const mod = await import(pathToFileURL(parsePath).href);

// 1) the named example: academic-dean-lms
const dean = mod.parseAgentFile('academic-dean-lms', readFileSync(path.join(agentsDir, 'academic-dean-lms.md'), 'utf8'));
ok('academic-dean-lms description matches field', dean.description === 'Architects curriculum and OBE mapping, manages LMS content, and generates study tools (Anki).', JSON.stringify(dean.description));
ok('academic-dean-lms usecase matches field', dean.usecase === 'Use to design new degree/school programs, create course content, map learning outcomes for accreditation, or set up the campus LMS.', JSON.stringify(dean.usecase));

// 2) an agent with EMPTY desc/usecase fields must stay empty (no body scrape)
const emptyAgent = mod.parseAgentFile('empty-agent', '---\nslug: empty-agent\nname: 🤖 Empty Agent\ndescription:\nusecase:\n---\n\nYour mission is to manage tactical training.');
ok('empty agent description empty', emptyAgent.description === '', JSON.stringify(emptyAgent.description));
ok('empty agent usecase empty', emptyAgent.usecase === '', JSON.stringify(emptyAgent.usecase));

// 3) for every real agent, parsed description/usecase equal the frontmatter fields
const files = readdirSync(agentsDir).filter((f) => f.endsWith('.md'));
let dAll = true, uAll = true, dSample = [], uSample = [];
for (const f of files) {
  const text = readFileSync(path.join(agentsDir, f), 'utf8');
  const slug = f.replace(/\.md$/, '');
  const p = mod.parseAgentFile(slug, text);
  const fmD = text.match(/^description:[ \t]*(.+)$/m);
  const fd = fmD ? fmD[1].trim().replace(/^['"]|['"]$/g, '') : '';
  const fmU = text.match(/^usecase:[ \t]*(.+)$/m);
  const fu = fmU ? fmU[1].trim().replace(/^['"]|['"]$/g, '') : '';
  if (p.description !== fd) { dAll = false; if (dSample.length < 6) dSample.push(`${slug}: parse="${p.description}" field="${fd}"`); }
  if (p.usecase !== fu) { uAll = false; if (uSample.length < 6) uSample.push(`${slug}: parse="${p.usecase}" field="${fu}"`); }
}
ok(`all ${files.length} descriptions equal their description: field`, dAll, dSample.join(' | ') || '(sample)');
ok(`all ${files.length} usecases equal their usecase: field`, uAll, uSample.join(' | ') || '(sample)');

console.log((fail === 0 ? 'FIELDS GREEN — desc/usecase from frontmatter' : fail + ' FAILURE(S)'));
process.exit(fail === 0 ? 0 : 1);
