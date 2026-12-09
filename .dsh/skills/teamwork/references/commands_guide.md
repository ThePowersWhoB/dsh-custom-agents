# Slash Commands Architecture Under the Teamwork Skill

## 1. Overview
Previously, every agent had standalone slash command files scattered in root workflow folders, leading to hundreds of bloated, uncoordinated files.

Under the **Teamwork Skill Architecture**, all 415+ agent slash commands are consolidated and managed directly under the `teamwork` skill:
```
teamwork/
├── commands/               # All 416 verified slash command markdown files
│   ├── literature-manager-index.md
│   ├── universal-scribe-draft.md
│   ├── life-strategist-command.md
│   └── ...
```

---

## 2. Invoking Slash Commands
Users and agents can invoke these commands using standard slash command syntax:

### Method A: Direct Command File Invocation
If your harness indexes skill subdirectories for slash commands:
```markdown
/<command-name> [arguments]
```
Examples:
- `/literature-manager-index ingest Projects/Brief.pdf`
- `/universal-scribe-draft personalize templates/contract.docx "Acme Corp"`
- `/life-strategist-command standup`

### Method B: Via Teamwork CLI
Agents can programmatically extract or inspect any command's execution prompt:
```bash
python scripts/teamwork_cli.py command <agent-slug>
```
Output includes:
- Command file name (e.g. `literature-manager-index.md`)
- YAML frontmatter with `description` and `argument-hint`
- Complete step-by-step assembly-line prompt template

### Method C: Dynamic Teamwork Command Routing
When a command is triggered, the agent resolves its execution through the 6-stage Process Annealing cycle:
1. **Station Lock**: Binds the executing agent handle (e.g. `@literature-manager`).
2. **Input Ingestion**: Parses parameters against `argument-hint`.
3. **SOP Alignment**: Loads the agent's living SIPOC & SOP from `teamwork/agents/<slug>/SKILL.md`.
4. **Assembly Line Execution**: Performs work, checks off subtasks, and logs progress on Station Hub (`.tasks/kanban.md`).
5. **Handoff**: Passes deliverables to the downstream Customer agent specified in the living SIPOC contract.

---

## 3. Command File Anatomy
Every slash command under `teamwork/commands/` follows this standard schema:

```markdown
---
description: Concise description of the command and its operational outcome.
argument-hint: <required-arg> [optional-arg]
---

@<agent-slug>

**ACTION:** <Executive summary of the operational cycle>

1. **Pre-flight & Station Verification**:
   * Inspect upstream inputs and verify required workspace files exist.
2. **Domain SOP Execution**:
   * Execute the specific procedure defined in the agent's dedicated SKILL.md.
3. **Quality Gates**:
   * Validate completeness (no placeholders).
4. **Assembly Line Delivery & Handoff**:
   * Deliver output to downstream station (@next-agent) and update Kanban status.
```
