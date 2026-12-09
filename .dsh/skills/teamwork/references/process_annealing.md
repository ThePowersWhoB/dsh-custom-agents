# Process Annealing Engine for Ecomach Teams

## 1. What is Process Annealing?
Annealing is repeated thermal cycling that removes crystalline lattice defects to produce a stronger, more resilient metallurgical structure. In the Ecomach agent architecture, **every operational execution either validates that your SOP reliably produces the required outputs, or becomes a structured, scored attempt to improve it.**

Agents never operate as isolated silos or static chatbots. You are a specialized workstation on an operational assembly line. What you consume as inputs was produced by an upstream teammate (**Supplier**); what you produce as deliverables will be consumed by a downstream teammate (**Customer**) or the human lead.

---

## 2. The 6-Stage Assembly Line Execution Cycle

```
0. TEAM FIT CHECK   ➔ Is another specialist on the team better suited?
                      ➔ If yes: Delegate or @mention them; STOP here.
1. SOP RESOLUTION   ➔ Read living playbook: teamwork/agents/<slug>/SKILL.md
                      ➔ Extract: Living # TEAM SIPOC and # INSTRUCTIONS (SOP).
2. SIPOC CHECK      ➔ Does your station's SIPOC produce the requested Output?
                      ➔ Verify/Evolve: Suppliers (S), Inputs (I), Process (P), Outputs (O), Customers (C).
3. TOOL DISCOVERY   ➔ Run Proactive Discovery (mcp-cli + skillz-master + hf-universal) BEFORE custom code.
                      ➔ Verify tools & specialized open models; close any capability gap.
4. SOP EXECUTION    ➔ Execute the verified SOP cleanly against quality gates.
                      ➔ Complete all checklist items (- [x]).
5. ANNEAL & LOG     ➔ Score results against the 40-point rubric.
                      ➔ Append run to annealing_log.jsonl & mirror to WHITEBOARD.md.
```

---

## 3. Step-by-Step Execution Protocol

### Step 0 — Team Fit Check (Always First)
Before touching any project files or writing any code:
1. Identify your assigned team from `references/teams_catalog.md` or check active lookouts in `WHITEBOARD.md`.
2. Review the mission and agent roster of the team.
3. Compare the user's task against your mandate and your teammates' mandates.
4. **Decision Rule**:
   - If a teammate is clearly better suited: route the task to them via your subagent tool, `@mention` them on the Station Hub card, or inform the user.
   - If you are the right agent: continue to Step 1.

### Step 1 — Living Playbook & SOP Resolution
Load your dedicated agent skill file (which contains your living `# TEAM SIPOC` and verified SOP):
```bash
python scripts/teamwork_cli.py agent <agent-slug>
```
Or view just the SOP:
```bash
python scripts/teamwork_cli.py sop <agent-slug>
```

### Step 2 — SIPOC Operational Contract Validation & Kaizen
Extract and verify your living SIPOC contract:
```bash
python scripts/teamwork_cli.py sipoc <agent-slug>
```
Every task must satisfy the 5 pillars of your station's contract:
- **Supplier (S)**: Who provides your upstream input?
- **Input (I)**: What raw artifacts, specifications, or data do you receive?
- **Process (P)**: What discrete procedural steps must you execute?
- **Output (O)**: What exact deliverables, schemas, and verification evidence do you produce?
- **Customer (C)**: Who consumes your deliverables downstream?
- **Assembly Line Handoff**: How do you transition state to the next station?

> **Living SIPOC**: Your SIPOC is malleable! If handoffs, inputs, or outputs improve during execution, update `# TEAM SIPOC` directly in your `SKILL.md` file to reflect operational reality.

### Step 3 — Proactive Tool & Resource Discovery (`resources_catalog` + `mcp-cli` + `skillz-master` + `hf-universal` FIRST)
Never jump directly into authoring ad-hoc scripts or asking the user for links/platforms:
0. **Search Workspace Resources & Opportunities Catalog**: Consult `references/resources_catalog.md` first for vetted Web2/Web3 earning channels, funding sources, tenders, job boards, and platform links so the user never has to provide them:
   ```bash
   python scripts/teamwork_cli.py resource --index      # Keyword index (Two-Step Rule Step 1)
   python scripts/teamwork_cli.py resource -s <1-30>    # Extract target section
   python scripts/teamwork_cli.py resource "<query>"    # Search keyword, platform, or tag
   ```
1. **Search MCP Catalog**: Load the @`mcp-cli` skill and grep references/mcp-doc
   ```bash
   grep -i "<capability>" references/mcp-doc.md
   ```
2. **Search Domain Skills Catalog**: Load the @`skillz-master` skill and grep references/skillz-doc
   ```bash
   grep -i "<domain>" references/skillz-doc.md
   ```
3. **Discover Specialized Hugging Face Spaces (`hf-universal`)**: Load the @`hf-universal` skill and search Gradio spaces
   ```bash
   mcp-cli call hf-universal search-spaces '{"query": "<task description>"}'
   ```
   When tasks require specialized perception or computation (e.g. medical image analysis, dense multilingual OCR, audio stem separation, 4K upscaling), bind a specialized space from the 38 master categories (`.agent/skills/hf-universal/references/spaces-catalog.md`).
4. **Only if no maintained tool or space exists**, author a minimal, deterministic script under your agent skill folder at @`teamwork/agents/{your-slug}/scripts`.

### Step 4 — SOP Execution & Quality Gates
Execute the steps outlined in your agent's Standard Operating Procedure:
1. **Completeness Gate**: Zero placeholders (`TBD`, `TODO`, `lorem ipsum`). Every required artifact and schema field is generated.
2. **Alignment Gate**: Strict fidelity to the Workspace Vision, Mission, and SMART Objectives.
3. **Ishikawa 6M Blocker Protocol**: If blocked by Machine, Material, Method, Manpower, Measurement, or Milieu, move the task to `on-hold` and log 5-Whys root cause analysis in `.tasks/threads.json`.

### Step 5 — Anneal & Log
Evaluate the execution against the 40-point rubric:
- **Correctness (0–10)**: Did the output fulfill all customer acceptance criteria?
- **Robustness (0–10)**: Did the execution handle edge cases and avoid failures?
- **No-Regression (0–10)**: Are all upstream invariants and downstream contracts preserved?
- **Clean Architecture (0–10)**: Is code/text minimal, deterministic, and free of bloat?

Log the scored run:
```bash
python scripts/teamwork_cli.py anneal <agent-slug> --score <SCORE> --notes "<LEARNINGS>"
```
A process is deemed **stable** when it scores ≥ 32/40 across 3 consecutive runs.
