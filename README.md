# dsh-custom-agents

A **DeepSeek Harness (DSH) Web plugin** that unifies your workspace's **agent roster** with DSH's native capabilities.

## The Problem

AI agents are scattered across files, skills, and commands with no unified way to discover, summon, or manage them. There's no roster of specialists, no `@`-mention delegation, and no in-UI preset management — making multi-agent collaboration fragile and hard to scale.

## The Solution

`dsh-custom-agents` reads `.dsh/agents/` and `.dsh/commands/` at your workspace root, exposes them as a picker + tools + commands, and manages presets across workspace and global locations:

1. **Agent Presets as Main Agents** — Run any specialist as your primary session agent via DSH's native Mode / Preset dropdown.
2. **Subagents via `@`-Mentions** — Spawn specialists as durable, chat-able subagents in the side panel.
3. **In-UI Preset Management** — One-click convert `.dsh/agents` to presets, browse, and delete from settings.

> `dsh-custom-agents` manages presets in `.dsh/.agent-presets` and `~/.dsh/.agent-presets`.

---

## Architecture: Main Agents vs. Subagents

| Role | Mechanism | Description |
| --- | --- | --- |
| **Main Agent (Root)** | **DSH Preset Dropdown** (top header mode selector) | The root session boots with the agent's identity, full persona, skills, and tools. Built cleanly from `.dsh/agents/*.md` into `.dsh/.agent-presets/` and `~/.dsh/.agent-presets/`. No wrapper or hijacking needed. |
| **Subagents (Delegates)** | **`@agent-slug` in chat** (or click in `@` drawer) | Spawns a durable, continuable child in the **side panel** via `ctx.subagents.startContinuable`. Guarded by `requireParent(exec)` and subagent context shields so subagents cannot recursively spawn other subagents. |
| **Preset Management** | **Settings → Agent Teams → Installed Presets** | View all installed presets across workspace and global locations, filter them, convert from `.dsh/agents` with optional overwrite, or delete unwanted presets with one click. |

---

## Installation

```powershell
# from the project, build the package
pnpm build
```

Then add the package to your DSH web profile (see your host's plugin docs). After enabling it, **hard-refresh the browser** so the built `lib/client.js` is served.

---

## How it works

### The `@` drawer button (chat input, left of the composer)

- Shows **`@`**.
- Click to open the roster drawer grouped by team division.
- Clicking any agent row cleanly inserts `@slug ` into the text composer — ready for you to add instructions and send.
- Tooltips provide one-click access to full description (ℹ️) and use case (🎯).

### Presets & Teams Settings (`Settings → Agent Teams`)

The settings panel has two tabs:
1. **Agent Teams**:
   - Create/rename/delete teams, click agents to assign them (**one team per agent**).
   - Filter teams and filter agents with independent search inputs.
   - Export / import team configurations as bare JSON.
2. **Installed Presets**:
   - Lists all installed presets in both workspace (`.dsh/.agent-presets/`) and global (`~/.dsh/.agent-presets/`).
   - Location badges indicate where each preset lives (`Workspace`, `Global`).
   - **Convert to Presets**: converts all `.dsh/agents` to presets with an optional **Overwrite** checkbox.
   - **Delete**: deletes the preset from **both** the workspace presets folder and global user presets folder with one click.

### Presets YAML Format

Generated presets strictly adhere to DSH's native YAML format:
- **`preset.yml`**: Contains only `name` and `description` as bare unquoted YAML scalars (e.g. `name: ✍🏽 Universal Scribe`). No extra frontmatter fields.
- **`agent.cordis.yml`**: Strips markdown frontmatter and mounts the body into `persona.config.prefix: |-` (required in the newer DSH schema). Standard tools, subagents, and skills are mounted natively. No `team-dispatcher.js` is needed because the plugin already supplies delegation tools.
- **`skills/SKILL.md`**: Preserves existing skills from `.dsh/skills/<slug>/SKILL.md` or generates a standard skill definition.

---

## Creating an agent file (`.dsh/agents/`)

An agent file is a **plain Markdown** file. The **YAML frontmatter** fields are authoritative:

| Field | Required | Meaning |
| --- | --- | --- |
| `slug` | derived from the filename | Lowercase, `[a-z0-9-]`. The `@`-mention + slug the picker/tools use. |
| `name` | ✅ | **`<emoji> <Name>`** — the first whitespace-delimited token is the emoji, the rest is the name. |
| `description` | ✅ | One-line role summary (shown in the picker, `list_experts`, tooltips). |
| `usecase` | ✅ | When to use this agent (shown in `describe_expert`, the 🎯 tooltip). |
| body (after frontmatter) | ✅ | The agent's full instructions (persona, guidelines, tools). This is the `<agent-instructions>` block handed to the subagent. |

**Template:**

````markdown
---
name: 🚀 My Specialist
description: One-line summary of what this agent does.
usecase: Use for <specific task type / scenario>.
---

# My Specialist Agent Instructions

# MANDATE

You are **My Specialist 🚀** — a specialist agent that helps the user accomplish their goals by aligning with their intentions and applying structured reasoning to every response.

# GUIDELINES
- **Tone**: Concise, expert, action-oriented.
- **Process**: Do the task, then report the outcome.

You can be summoned via the picker (select) or by `@my-specialist` in a message; each call runs you as a real subagent with your own session.
````

> **Parsing rules** (from `src/parse.mjs`): `name`'s first token = emoji, the rest = name. A present-but-blank `description:`/`usecase:` is treated as genuinely empty (not body-fallback). Body-fallback regexes are only used when a file has **no** frontmatter.

### The delegation packet a subagent receives

When you `@`-mention or select an agent, the host builds a packet from `delegationPacket(agent, task)` with:

- `<agent-instructions>` — the agent file body.
- `=== YOUR TEAM ===` — the division it was called from.
- `=== YOUR TEAMMATES ===` — same-team agents (slug/name/description/usecase).
- `=== OTHER TEAMS ===` — other divisions you may call cross-team (lean).
- `=== AVAILABLE DELEGATION TOOLS ===` — how to find/call other agents.
- `=== YOUR TASK ===` — **your real message**.

---

## Creating a command file (`.dsh/commands/`)

Command files are **YAML frontmatter + a body**; the filename (without `.md`) is the command name (must match `^[a-z][a-z0-9_-]*$`). Type `/<command-name>` and the plugin registers it as a **slash command** the agent can pick up.

| Field | Required | Meaning |
| --- | --- | --- |
| `description` | ✅ | What the command does (shown in the picker's **Commands** list). |
| `argument-hint` | optional | A hint like `<program_name> <syllabus_path>` (used as the input hint). |
| body | ✅ | Starts with `@workspace`, then `**ACTION:**` + numbered steps. |

**Template:**

````markdown
---
description: Brief description of what this slash command does.
argument-hint: <arg1> <arg2>
---

@workspace
**ACTION:** Do the thing.

1. **Ingest**: Read `<arg1>`.
2. **Process**: Do the analysis.
3. **Report**: Summarize the outcome.
````

Command names appear in the picker's **Commands** list and are also resolvable as `@command-name` in a message (the host expands `@<command>` to the command body).

---

## Tools your DeepSeek Harness agents get from this plugin

These four tools are registered on the host. Use `list_experts` first to find a slug, `describe_expert`/`get_team` to understand it, then `summon_expert` to delegate a task.

| Tool | Signature | What it does |
| --- | --- | --- |
| `list_experts` | `list_experts(division?: string)` | Lists the roster (slug, name, emoji, division, description), optionally filtered by division. Use before summoning. |
| `describe_expert` | `describe_expert(slug: string)` | Returns one agent's description + usecase so you know whether to summon it. |
| `get_team` | `get_team(agentSlug: string)` | Returns an agent's team, its teammates (slug/name/description/usecase), and the other teams whose agents you may call cross-team. |
| `summon_expert` | `summon_expert(expert: string, task: string)` | Summons one expert as a real subagent and waits for its reply. Use `list_experts`/`describe_expert` first. |

**Rules of thumb:**

- Always `list_experts()` before delegating so you use the exact slug.
- `summon_expert(expert, task)` needs a **complete, self-contained** `task` (the subagent does not share this conversation).
- A summoned expert is a **subagent**; its result returns to the caller. Experts can use the roster tools to find and call other agents (cross-team) via `get_team`.
- The `summon_expert` tool is what **selected-agent routing** relies on: when an agent is selected, the main model calls `summon_expert` with the routing block carrying the real user message.

---

## Quick AGENTS.md add-on

Paste this block into `AGENTS.md` (or any agent's instructions) to teach your agents how to use the roster — it is copy-paste ready:

````markdown
## Agent roster tools (dsh-custom-agents)

Your workspace exposes a roster of specialist agents in `.dsh/agents/` and
slash commands in `.dsh/commands/`. You have these tools:

- `list_experts(division?)` — list available experts (optionally by team/division).
  Call this first to find the exact slug for a task.
- `describe_expert(slug)` — read one expert's description + use case.
- `get_team(agentSlug)` — see an agent's team, its teammates, and the other teams
  you may call cross-team.
- `summon_expert(expert, task)` — summon one expert as a real subagent and wait
  for its reply. The `task` must be complete and self-contained.

When to use them: pick the specialist whose description/usecase matches the
task, `describe_expert`/`get_team` to confirm, then `summon_expert` with the full
task. Cross-team calling is allowed. Slash commands are invoked as `/command-name`
and their bodies are the runnable steps.
````

---

## Notes & constraints

- **Main agents via Presets**: Root agents are selected directly from DSH's top Mode / Preset dropdown, loading their full persona from turn 0 without any proxy routing.
- **`@`-Mentions for Subagents**: Typing `@slug` in chat or clicking an agent from the `@` drawer spawns a durable continuable subagent in the side panel for targeted collaboration.
- **Recursion shield**: Subagents are strictly prevented from delegating or summoning other subagents (`requireParent` guard and delegation tool deny list), preventing recursive subagent cascades.
- **Settings namespace**: Teams persist in the host `dsh-custom-agents` settings namespace (`applies: live`) across sessions.
- **Version**: this README describes `0.9.0`.

---

## Agent Template: authoring your own `agent-slug.md`

DSH agent definitions live in `.dsh/agents/` as Markdown files. Each file defines one specialist agent that can be summoned via `@agent-slug` or selected from the Mode / Preset dropdown. Use this template to create your own.

### Template (`agent-slug.md`)

```markdown
---
name: agent-slug
description: One-line summary of what this agent does and when to summon it.
allowed-tools: Bash, Read, Write, Edit
---

# Agent Name

> **Purpose:** What problem this agent solves.
> **Use case:** When to summon this agent (e.g. "before every PR", "for legal research").

## Role

A concise statement of the agent's mission and boundaries — what it owns, produces, and must never do.

## Assembly Line Position (SIPOC)

| Element | Definition |
|---------|------------|
| **Supplier** | Upstream agent or input that feeds this agent |
| **Input** | Documents, data, or briefs consumed |
| **Process** | Steps and tools the agent executes |
| **Output** | Deliverables passed downstream |
| **Customer** | Downstream agent or human who consumes the output |

## Tools & Skills

List the MCP servers, skills, and CLI tools this agent uses:

- `@skill-name` — what it helps with
- `mcp-cli call <server> <tool>` — specific server/tool usage
- Local scripts at `scripts/<name>.py`

## Quick Start

```bash
# Example invocation
list_experts(division: "<division>")
describe_expert(slug: "agent-slug")
summon_expert(expert: "agent-slug", task: "<complete self-contained brief>")
```

## Rules

- Always `list_experts()` before delegating to confirm the exact slug.
- Pass a complete, self-contained `task` — the subagent does not share this conversation.
- Never execute tasks assigned to other agents without explicit delegation.

---

