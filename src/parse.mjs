// Roster file parsers for dsh-custom-agents — pure string logic per PRD v0.3 §4.
// Agent files: plain markdown (NOT YAML). Command files: YAML frontmatter + @workspace body.

const DEFAULT_EMOJI = '\u{1F916}'; // robot face fallback (FM3)

// Pull the field `key` (name/description/usecase/slug) out of the YAML frontmatter
// block that opens an agent file. Returns undefined when there is no frontmatter
// block or no such key; returns '' when the key is present but blank (e.g.
// `description: `) — a blank field is AUTHORITATIVE empty, not body-fallback.
// Values stay on their own line (`.+` does not cross `\n`), so a colon inside the
// value (e.g. "Manages 18 U.S.C. § 2257...") is safe.
const AGENT_FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\s*/;
function frontmatterField(text, key) {
  const block = AGENT_FM_RE.exec(String(text ?? ''));
  if (!block) return undefined;                       // no frontmatter block
  // [ \t]* not \s* — \s would swallow the newline after a blank value (e.g.
  // "description: \nusecase:") and grab the next line as this field's value.
  const m = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(block[1]);
  if (!m) return undefined;                           // key absent
  return m[1].trim().replace(/^['"]|['"]$/g, '');     // '' when blank
}

// MANDATE form:   You are **<Name> <emoji>**
// CORE DIRECTIVE: You are the <emoji> <Name>.
// The YAML frontmatter `name:`/`description:`/`usecase:` fields are authoritative
// ("name: <emoji> <Name>"). The body CORE-DIRECTIVE regex over-captures for agents
// whose directive adds a comma phrase (e.g. 'You are the 🚀 Accounting Manager,
// directing the financial health...'), and the body description/usecase regexes
// scrape the wrong text for many agents — so ALL three come from the frontmatter.
// The body regexes are only a fallback when a file has no frontmatter block (or the
// specific key is absent, not blank).
export function parseAgentFile(slug, text) {
  const raw = typeof text === 'string' ? text : '';
  const out = { slug, name: slug, emoji: DEFAULT_EMOJI, description: '', usecase: '', body: raw };
  if (!raw) return out;

  // Authoritative (frontmatter). A present-but-blank field is '' and stays so.
  const fmName = frontmatterField(raw, 'name');
  const fmDescription = frontmatterField(raw, 'description');
  const fmUsecase = frontmatterField(raw, 'usecase');
  if (fmName !== undefined) {
    const sp = fmName.search(/\s/);
    if (sp < 0) {
      out.name = fmName;                              // single token — no leading emoji
    } else {
      out.emoji = fmName.slice(0, sp);                // first whitespace-delimited token = emoji
      out.name = fmName.slice(sp + 1).trim();         // the rest = canonical name
    }
  }
  if (fmDescription !== undefined) out.description = fmDescription;
  if (fmUsecase !== undefined) out.usecase = fmUsecase;

  // Fallback (no frontmatter block): body title, then CORE DIRECTIVE / MANDATE,
  // then the body description/usecase regexes.
  if (out.name === slug) {
    const title = raw.match(/^#\s+(.+?)\s+Agent Instructions\s*$/m);
    if (title) out.name = title[1].trim();
  }
  if (out.emoji === DEFAULT_EMOJI) {
    const core = raw.match(/You are the\s+(\S+)\s+(.+?)\./m);
    const mandate = raw.match(/You are \*\*(.+?)\*\*/m);
    if (core) {
      out.emoji = core[1];          // CORE DIRECTIVE: emoji FIRST
      if (out.name === slug) out.name = core[2].trim();
    } else if (mandate) {
      const inner = mandate[1].trim();
      const sp = inner.lastIndexOf(' ');
      if (sp > 0) {                 // MANDATE: emoji is the LAST token
        if (out.name === slug) out.name = inner.slice(0, sp).replace(/\*+/g, '').trim();
        out.emoji = inner.slice(sp + 1);
      }
    }
  }
  if (!out.emoji) out.emoji = DEFAULT_EMOJI;
  if (fmDescription === undefined && !out.description) {
    const mission = raw.match(/Your mission is\s+(.+?)\./m);
    if (mission) out.description = mission[1].trim();
  }
  if (fmUsecase === undefined && !out.usecase) {
    const usecase = raw.match(/[-*]\s*\*\*Process Awareness\*\*:\s*(.+)/m);
    if (usecase) out.usecase = usecase[1].trim();
  }

  return out;
}

// PRD §4 strip regex, verbatim: /^---\r?\n[\s\S]*?\r?\n---\s*/
const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\s*/;

export function stripFrontmatter(text) {
  return String(text ?? '').replace(FRONTMATTER_RE, '');
}

export function validateCommandName(name) {
  return /^[a-z][a-z0-9_-]*$/.test(name);
}

export function parseCommandFile(id, text) {
  const raw = typeof text === 'string' ? text : '';
  const out = { id, name: id, description: '', argumentHint: '', body: '' };
  if (!raw) return out;
  const desc = raw.match(/^description:\s*(.+)$/m);
  if (desc) out.description = desc[1].trim().replace(/^['"]|['"]$/g, '');
  const hint = raw.match(/^argument-hint:\s*(.+)$/m);
  if (hint) out.argumentHint = hint[1].trim();
  out.body = stripFrontmatter(raw).trim();
  return out;
}