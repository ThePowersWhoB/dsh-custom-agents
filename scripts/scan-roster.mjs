// Diagnostic: parser robustness stats across ALL roster files.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseAgentFile, parseCommandFile, validateCommandName } from '../src/parse.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const W = join(here, '..', '..', '..', '..', '.dsh');
for (const dir of ['agents', 'commands']) {
  const files = readdirSync(join(W, dir)).filter((f) => f.endsWith('.md'));
  let noEmoji = 0, noDesc = 0, noUsecase = 0, badName = 0, emptyBody = 0;
  for (const f of files) {
    const t = readFileSync(join(W, dir, f), 'utf8');
    const id = f.replace(/\.md$/, '');
    const r = dir === 'agents' ? parseAgentFile(id, t) : parseCommandFile(id, t);
    if (r.emoji === '\u{1F916}') noEmoji++;
    if (!r.description) noDesc++;
    if (dir === 'agents' && !r.usecase) noUsecase++;
    if (dir === 'commands' && !validateCommandName(id)) badName++;
    if (!r.body) emptyBody++;
  }
  console.log(`${dir}: total=${files.length} defaultEmoji=${noEmoji} noDesc=${noDesc} noUsecase=${noUsecase} badCmdName=${badName} emptyBody=${emptyBody}`);
}
