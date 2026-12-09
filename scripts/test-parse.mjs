import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseAgentFile, parseCommandFile, validateCommandName } from '../src/parse.mjs';

const here = dirname(fileURLToPath(import.meta.url));
let workspace = join(here, '..', '..', '..', '..');
if (!existsSync(join(workspace, '.dsh', 'agents'))) {
  const fallback = 'C:\\Users\\nomvu\\OneDrive\\Desktop\\ecomach\\global-workspace';
  if (existsSync(join(fallback, '.dsh', 'agents'))) workspace = fallback;
}
let failures = 0;
function check(label, cond, actual) {
  if (cond) console.log('  PASS  ' + label);
  else { failures++; console.log('  FAIL  ' + label + '  actual=' + JSON.stringify(actual)); }
}

console.log('== Real file: 2257-compliance-officer.md ==');
const agentText = readFileSync(join(workspace, '.dsh', 'agents', '2257-compliance-officer.md'), 'utf8');
const a = parseAgentFile('2257-compliance-officer', agentText);
check('name', a.name === '2257 Compliance Officer', a.name);
check('emoji is shield U+1F6E1 range', a.emoji.includes('\u{1F6E1}'), a.emoji);
check('description non-empty', a.description.length > 0, a.description);
check('usecase non-empty', a.usecase.length > 0, a.usecase);

console.log('== Real command file test ==');
const cmdFile = existsSync(join(workspace, '.dsh', 'commands', 'academic-dean-curriculum-build.md'))
  ? 'academic-dean-curriculum-build.md'
  : (existsSync(join(workspace, '.dsh', 'commands', 'autoresearch.md')) ? 'autoresearch.md' : null);

if (cmdFile) {
  const cmdId = cmdFile.replace(/\.md$/, '');
  const cmdText = readFileSync(join(workspace, '.dsh', 'commands', cmdFile), 'utf8');
  const c = parseCommandFile(cmdId, cmdText);
  check('description non-empty', c.description.length > 0, c.description);
  check('frontmatter stripped', !c.body.startsWith('---'), null);
  check('command name valid', validateCommandName(c.id), c.id);
} else {
  console.log('  SKIP  no command file found in .dsh/commands');
}

console.log('== Synthetic: CORE DIRECTIVE form ==');
const coreText = '# Coder Agent Instructions\n# CORE DIRECTIVE\nYou are the \u{1F9E9} Coder. Your mission is to write code.\n# GUIDELINES\n- **Process Awareness**: Use when building features.';
const a2 = parseAgentFile('coder', coreText);
check('core name', a2.name === 'Coder', a2.name);
check('core emoji', a2.emoji === '\u{1F9E9}', a2.emoji);
check('core description', a2.description === 'to write code', a2.description);
check('core usecase', a2.usecase === 'Use when building features.', a2.usecase);

console.log('== Synthetic: missing emoji + malformed command ==');
const a3 = parseAgentFile('noemoji', '# X Agent Instructions\nSome text without mandate lines.');
check('default emoji', a3.emoji === '\u{1F916}', a3.emoji);
const c2 = parseCommandFile('bad', 'no frontmatter here at all');
check('malformed command survives', c2.body === 'no frontmatter here at all' && c2.description === '', c2);
const c3 = parseCommandFile('ok', '---\ndescription: "Quoted desc"\nargument-hint: <x>\n---\n\n@workspace\n**ACTION:** Do it.');
check('quoted description unquoted', c3.description === 'Quoted desc', c3.description);

console.log(failures === 0 ? '\nALL PASS' : '\n' + failures + ' FAILURE(S)');
process.exit(failures === 0 ? 0 : 1);
