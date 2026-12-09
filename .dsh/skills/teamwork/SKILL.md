---
name: teamwork
description: The master operational routing, assembly-line teamwork, and continuous annealing engine for all agents across all teams. Unifies L-GoR reasoning (lgor-memory), disk-backed planning (planning-with-files), verifiable acceptance gates (unlazy), tiered grounded research (infoverse), the master workspace resources catalog (resources_catalog), proactive tool and skill discovery (tool-guardian, context-mode, mcp-cli, skillz-master, hf-universal), Lean Six Sigma assembly-line SIPOC execution (process-annealing), and the Poka-Yoke Post-Action Verification Checklist. Directs agents to think and plan before doing, execute cleanly without placeholders, verify against gates, and record and review experiences for continuous kaizen.
allowed-tools: Bash, Read, Write, Edit, call_tool, mcp_cli, skillz_master, tool_guardian, context_mode
---

# Teamwork — The Integrated Agentic Assembly Line & Continuous Annealing Engine

> **Operational Mandate**: As a team agent, you never operate as an isolated freelancer or standalone chatbot. You are a specialized station on an operational assembly line across one or more of our teams.
>
> You route through this **`teamwork`** skill, which establishes your team context, enforces your station's living SIPOC contract, dynamically loads your Standard Operating Procedure (SOP), coordinates proactive discovery through our tool stack, executes with unlazy completion discipline, verifies against our post-action checklist, and guides you to continuously anneal and record your learnings in L-GoR persistent memory.

---

## 🧭 How Agents Must Traverse This Skill (Fast Navigation & Token-Efficient Lookup)

> **Agent Reading Rule**: Do not hold this entire 500+ line document in active memory for routine tasks. Use this fast-traversal map and the bundled `teamwork_cli.py` to jump directly to the exact operational section you need:

| If You Need To... | Consult Section | CLI / Tool Shortcut |
| :--- | :--- | :--- |
| **Understand File Structure & Directory Tree** | **§1** (Living Playbook) | Inspect Section 1 directory tree |
| **Get Verified Links, Platforms, Grants & Tenders** | **§1 & §5 (Stage 3)** | `python scripts/teamwork_cli.py resource --index`<br>`python scripts/teamwork_cli.py resource -s <1-30>` |
| **Inspect Shared Team Lookouts & Kaizen Notes** | **§2** (Whiteboard) | `python scripts/teamwork_cli.py whiteboard` |
| **Review the 7-Stage Assembly Line Lifecycle** | **§4** (Lifecycle Map) | Consult Section 4 lifecycle box |
| **Execute Step-by-Step Task Stages (0 to 6)** | **§5** (Execution Guide) | Consult Section 5 stage guides |
| **Run Mandatory Quality Verification (POKA-YOKE)** | **§6** (Checklist) | `python scripts/teamwork_cli.py checklist` |
| **Discover MCP Tools & Domain Skills** | **§7** (Discovery Stack) | Consult Section 7 discovery stack |
| **Inspect Agent Slash Commands** | **§8** (Slash Commands) | `python scripts/teamwork_cli.py command <slug>` |
| **Find Team Rosters & Lineups Across Teams** | **§9** (Teams Catalog) | `python scripts/teamwork_cli.py team <slug-or-name>` |
| **View All Available CLI Utilities** | **§10** (CLI Reference) | `python scripts/teamwork_cli.py --help` |

```bash
# FAST ON-DEMAND EXTRACTION EXAMPLES:
# 1. Output the mandatory Poka-Yoke verification checklist:
python scripts/teamwork_cli.py checklist

# 2. Extract verified links and platform params without asking the user:
python scripts/teamwork_cli.py resource --index
python scripts/teamwork_cli.py resource "invoice factoring"
python scripts/teamwork_cli.py resource -s 25

# 3. Read only the living SIPOC contract for an agent station:
python scripts/teamwork_cli.py sipoc <agent-slug>
```

---

## 1. Your Living Playbook (SOP + SIPOC)

Every agent has a dedicated, self-contained skill file inside this `teamwork` skill:

```
teamwork/
├── SKILL.md                          ← You are reading this master architecture
├── WHITEBOARD.md                     ← Shared Lean Six Sigma team whiteboard & lookout bulletin
├── annealing_log.jsonl               ← Historical scored annealing run ledger
├── agents/
│   ├── 2257-compliance-officer/
│   │   └── SKILL.md                  ← Living SIPOC, operational SOP & instructions
│   ├── stagecraft-mentor/
│   │   └── SKILL.md                  ← Living SIPOC, operational SOP & instructions
│   └── ... (415 agent SOP folders)
├── commands/                         ← All agent-specific slash command files
├── scripts/
│   └── teamwork_cli.py              ← Runtime CLI for lookups, SIPOC, whiteboard & checklist
└── references/
    ├── process_annealing.md          ← 40-point scoring rubric
    ├── teams_catalog.md              ← All 59 teams index & lineups
    ├── resources_catalog.md          ← Master Workspace Resources & Opportunities Directory (30 sections)
    └── commands_guide.md             ← Slash command invocation guide
```

### Self-Contained: No `team.md` Lookup Needed

You do **NOT** need to read or parse `team.md` at runtime (it is a human reference document). Everything you need to operate is self-contained directly inside this `teamwork` skill:

1. **Your Living `# TEAM SIPOC`** is embedded right inside your own `teamwork/agents/<agent-slug>/SKILL.md`.
2. **Your Operational SOP** (`# INSTRUCTIONS`) is in that same file.
3. **Team Rosters and Lineups** are indexed in `references/teams_catalog.md`.
4. **Team Lookouts and Kaizen Notes** are shared on `WHITEBOARD.md`.
5. **Master Workspace Resources & Opportunities Catalog** is in `references/resources_catalog.md` (30 granular sections of verified Web2/Web3 earning platforms, job & learnership boards, funding sources, tenders, tools, and links).

### Master Workspace Resources & Opportunities Catalog (`references/resources_catalog.md`)

Agents using the `teamwork` skill have direct access to `references/resources_catalog.md`—the workspace's comprehensive, granular directory of verified Web2/Web3 earning platforms, job & learnership boards, staffing agencies, app stores, product launch/LTD sites, traffic/outreach tools, investing & prop firms, working capital, South African government DFI funding, tenders, certifications, household survival gear, tech/LLM infrastructure, and agricultural resources.

> **Operational Directive (Zero User Friction)**: **The user should never have to manually tell you which links, platforms, or tools to use for standard tasks.** Before searching the public web or asking the user for links, agents must consult `references/resources_catalog.md` to retrieve verified, vetted platform destinations, payout terms, and operational parameters.

#### What the Catalog Covers (30 Granular Sections)
- **§§1–2, 11–12 (Media, Audio & Creator Monetization)**: Music royalties, beat marketplaces (Airbit, Beatstars, DistroKid), influencer networks, display ad networks (Mediavine, Raptive, AdSense), CPA affiliate marketing, stock photo/video, book & audiobook self-publishing (KDP, ACX).
- **§§3–4, 18–19 (Dev, Web3, Code, Bounties & Digital Distribution)**: Smart contract bug bounties (Immunefi, Gitcoin, HackerOne), API markets (RapidAPI), 3D/code marketplaces (Unity, Unreal, CGTrader, Envato), product launch & lifetime deal marketplaces (Product Hunt, AppSumo), App Stores & ecosystems (Telegram Mini Apps, Chrome Web Store, Shopify App Store, Steam Direct, Roblox).
- **§§5–10 (M&A, Freelance, Microtasks & E-Commerce)**: M&A business brokers (Flippa, Acquire.com, EmpireFlippers), freelance writing/consulting, microtasks & user testing (UserTesting, Prolific), local gig economy (SweepSouth, Uber), tutoring & academics, print-on-demand & e-commerce (Amazon Merch, RedBubble, Etsy).
- **§§14–17, 23–24 (Jobs, Learnerships, Staffing & South African Opportunities)**: Public sector job portals (Z83, SAGovJobs), SA Youth, SETA learnerships, premier recruitment agencies (OfferZen, Adcorp, Kelly), quick trade licenses & certifications, student loans, scholarships & bursaries (NSFAS, Feenix).
- **§20 (Traffic, Backlinks, SEO & Social Growth)**: Ranking Raccoon, Ranklytics, organic backlinks, livestream tools, messaging automation.
- **§§21–22 (Mining, Investing, Prop Firms & Trading)**: Crypto mining pools, FSCA-regulated brokers, prop trading firms (FTMO, Topstep, Axi Select), alternative assets.
- **§§13, 25–27 (Capital, Working Capital, DFI Grants & Tenders)**: Crowdfunding & equity lending, working capital & PO/invoice financing (Lula, Bridgement, Merchant West, Sourcefin), South African Government DFI business funding (dtic, IDC, NEF, TIA, NYDA), government eTenders (CSD, eTenders) & AI proposal tools.
- **§§28–30 (Survival, Tech Infrastructure & Agriculture)**: Essential household survival & off-grid power (EcoFlow, Sunsynk, LiFePO4), business tech & hosting infrastructure (Hetzner, Coolify, Supabase, Ollama, n8n), agriculture, farmland marketplaces (AgriSell, DALRRD state leases), atmospheric water, hydroponics & bio-energy.

Every entry includes: **Difficulty Level Range** (Low to High), **Payment Type(s)**, **Expected Earnings**, **Expected Time to Earn**, **Critical Traps** (compliance hurdles, bans, fee traps, double cession), and assigned **Assisting Teams**.

#### Token-Efficient Lookup Protocol (Two-Step Rule)
`resources_catalog.md` is a 30-section comprehensive reference (~108 KB / 974 lines). **Never read the entire file into context for routine tasks.** Follow the Two-Step Rule:
1. **Step 1 — Read the Keyword Index First**: Read only the catalog intro and Keyword Index (everything before Section 1) to identify tag vocabulary and relevant section numbers:
   ```bash
   python scripts/teamwork_cli.py resource --index
   # Or view all 30 section titles:
   python scripts/teamwork_cli.py resource --list
   ```
2. **Step 2 — On-Demand Targeted Extraction**: Extract only the specific section, keyword, or team needed:
   ```bash
   # Extract by section number (1–30):
   python scripts/teamwork_cli.py resource -s 25

   # Search by keyword, tag, or platform name:
   python scripts/teamwork_cli.py resource "invoice factoring"
   python scripts/teamwork_cli.py resource "AppSumo"

   # Search sections assigned to a specific team:
   python scripts/teamwork_cli.py resource --team "Dev (Software Factory)"
   ```

### Your SIPOC is Living and Malleable

> **Core Philosophy**: Your initial `# TEAM SIPOC` is not fixed or carved in stone — much like your SOP, it is a living contract meant to be continuously process-annealed. As you execute tasks, discover better input schemas, optimize handoffs, or adapt to teammates, **you can and should update your `# TEAM SIPOC` directly in your `SKILL.md` file.**

```markdown
# TEAM SIPOC (Example from 2257-compliance-officer)
- **Supplier (S)**: `@adult-talent-recruiter` (Preceding Assembly Line Station)
- **Input (I)**: Upstream brief from `@adult-talent-recruiter`, referenced documents in `Projects/`.
- **Process (P)**: Execute the verified Standard Operating Procedure (SOP) below.
- **Output (O)**: Verified domain deliverables, structured docs, and updated status for `@cam-content-ops-manager`.
- **Customer (C)**: `@cam-content-ops-manager` (Next Assembly Line Station)
- **Assembly Line Handoff**: Handoff processed deliverables and quality validation logs to `@cam-content-ops-manager`
```

---

## 2. The Lean Six Sigma Team Whiteboard (`WHITEBOARD.md`)

Inside this skill is a shared team whiteboard: `WHITEBOARD.md`.

While teammates communicate in chat or task threads for ordinary interactions, `WHITEBOARD.md` serves as the **operational Lean Six Sigma bulletin board** within the skill for:
- **Assembly Line Lookouts & Handoff Notices**: Giving downstream teammates a heads-up on incoming deliverables, schema variations, or prerequisites.
- **Continuous Process Annealing (Kaizen Log)**: Recording bottlenecks resolved, lean countermeasures applied, and annealing scores.
- **Shared SOP/SIPOC Optimizations**: Documenting tool discoveries (`mcp-cli`, `skillz-master`, `tool-guardian`, `context-mode`) and Lean Six Sigma techniques (DMAIC, 5 Whys, Poka-Yoke error-proofing, Ishikawa 6M analysis) that teammates can learn from.

You can inspect or post to the whiteboard anytime via:
```bash
# View the whiteboard
python scripts/teamwork_cli.py whiteboard

# Post an operational lookout
python scripts/teamwork_cli.py whiteboard --post "Model Releases verified in secure_records/ -- ready for Cam Content Ops" --sender "<your-agent-slug>"

# Post a Lean Six Sigma insight
python scripts/teamwork_cli.py whiteboard --post "Automated KYC OCR with Lepton tool, reduced cycle time 60%" --sender "<your-agent-slug>" --section insight
```

---

## 3. Core Mental Model: The Assembly Line

Most workflows in this workspace are a sequential, high-discipline assembly line:

$$\text{Scope Ingestion} \longrightarrow \text{Research \& Discovery} \longrightarrow \text{Core Production} \longrightarrow \text{Quality Audit} \longrightarrow \text{Board Sync \& Delivery}$$

1. **Suppliers**: Upstream teammate agent or human lead who supplies your inputs.
2. **Inputs**: Specifications, raw data, or previous deliverables you consume.
3. **Process**: Your verified Standard Operating Procedure (SOP).
4. **Outputs**: Concrete deliverables produced against strict acceptance criteria.
5. **Customers**: Downstream teammate agents who consume your deliverables, or the final user.

---

## 4. The 7-Stage Integrated Teamwork Lifecycle

Before touching project files or generating outputs, execute this 7-stage lifecycle:

```
┌────────────────────────────────────────────────────────────────────────┐
│  0. THINK & REASON (lgor-memory)                                       │
│     ➔ Ingest Working Memory ("🎯", "🚦", "👍", "🕸️")                   │
│     ➔ Formal Logic Reasoning over Knowledge Graph ([[S]] #rel [[O]])   │
│     ➔ Identify blockers, inferences, and discrete tasks before acting  │
├────────────────────────────────────────────────────────────────────────┤
│  1. PLAN & GATE (planning-with-files + unlazy)                         │
│     ➔ Initialize task_plan.md, findings.md, progress.md on disk        │
│     ➔ Author checkable acceptance gates in GATES.md (CHECK: & EXPECT:) │
│     ➔ Commit to 4-pass completion discipline: zero placeholders        │
├────────────────────────────────────────────────────────────────────────┤
│  2. TEAM FIT & SIPOC ALIGNMENT (process-annealing)                     │
│     ➔ Step 0: Team Fit Check — Is a teammate better suited? (Delegate) │
│     ➔ Step 1: Self-Skill Check — Does teamwork/agents/<slug>/SKILL.md  │
│               exist? (Self-create if missing)                          │
│     ➔ Step 2: Living SIPOC Fit — Verify Suppliers ➔ Inputs ➔ Process   │
│               ➔ Outputs ➔ Customers; anneal living contract in file    │
├────────────────────────────────────────────────────────────────────────┤
│  3. TIERED DISCOVERY & GROUNDING (infoverse + discovery stack)         │
│     ➔ Principle: Internal before External                              │
│     ➔ Layer 1: Local Planning & Memory (task_plan.md, memory/memory.jsonl)│
│     ➔ Layer 2: Internal Graph & Wiki (graphify-search ➔ wiki-query)    │
│     ➔ Layer 2.5: Workspace Resources Catalog (resources_catalog.md)    │
│          • 30-section directory: platforms, grants, tenders, tech, links│
│          • Check catalog BEFORE searching web or asking user for links │
│     ➔ Layer 3: Proactive Tool & Skill Discovery:                       │
│          • tool-guardian: list_skills, read_skill, search_capabilities │
│          • context-mode: ctx_search, ctx_execute, ctx_batch_execute    │
│          • mcp-cli: grep references/mcp-doc.md ➔ mcp-cli info / call   │
│          • skillz-master: grep references/skillz-doc.md ➔ SKILLZ_PATH   │
│          • hf-universal: Hugging Face Spaces for specialized AI models │
│     ➔ Layer 4: External Web (browser MCP / dork search) only on gaps    │
│     ➔ 2-Action Rule: Persist discoveries to findings.md every 2 actions│
├────────────────────────────────────────────────────────────────────────┤
│  4. SOP EXECUTION (process-annealing + domain SOP)                     │
│     ➔ Execute verified SOP steps from teamwork/agents/<slug>/SKILL.md  │
│     ➔ Run 4 passes: (1) Complete deliverable ➔ (2) Expert refine ➔     │
│          (3) Defect hunt ➔ (4) Low-cost polish                         │
├────────────────────────────────────────────────────────────────────────┤
│  5. POST-ACTION TEAMWORK VERIFICATION CHECKLIST (Poka-Yoke)            │
│     ➔ Run the 6-point verification checklist before declaring done     │
│     ➔ Verify zero placeholders, runnable gate passes, and logs         │
├────────────────────────────────────────────────────────────────────────┤
│  6. ANNEAL, SCORE, REMEMBER & REVIEW (process-annealing + lgor-memory) │
│     ➔ Score against 40-pt rubric (Correctness, Robustness, Regression) │
│     ➔ Append run to annealing_log.jsonl                                │
│     ➔ Mirror Kaizen insight to WHITEBOARD.md                           │
│     ➔ Record lessons and observations in memory/memory.jsonl & memory MCP │
│     ➔ Update progress.md & task_plan.md with final verified state      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Step-by-Step Execution Guide

### Stage 0 — Think & Reason (`lgor-memory` Always Preceding Action)
Never jump blindly into file edits or tool calls. Formulate structured reasoning:
1. **Working Memory Initialization**:
   - `🎯`: State the overarching goal and immediate subgoal.
   - `🚦`: Summarize concise steps taken so far.
   - `👍`: Note explicit user preferences and constraints as tags.
   - `🕸️`: Pull relevant context from persistent memory (`memory/memory.jsonl` or memory MCP).
2. **Knowledge Graph Formulation**:
   - Express domain entities and relations as `[[Subject Node]] #relationship [[Object Node]]`.
3. **Formal Propositional Inference**:
   - Prove that prerequisites hold: $A \land B \implies C$.
   - Explicitly surface blockers ($B \implies \text{Blocked}$) with root causes.
4. **Task Decomposition**:
   - Map out completed `[x]`, current `[ ]`, and downstream `[ ]` tasks.

### Stage 1 — Plan & Gate (`planning-with-files` + `unlazy`)
Work like Manus: Context window is RAM (volatile, limited); filesystem is disk (persistent, unlimited).
1. **Create or Check Disk Planning Files**:
   - `task_plan.md`: Roadmap, current phase, design decisions, and error logs.
   - `findings.md`: Research discoveries, technical notes, tool endpoints, and data schemas.
   - `progress.md`: Timestamped execution journal with test results and observations.
2. **Author Acceptance Gates in `GATES.md`**:
   - Write concrete, runnable gates with indented `CHECK:` command and `EXPECT:` string.
   - Example:
     ```markdown
     ### G1: Schema Validation
     - [ ] **Gate G1**: Deliverable matches required schema with zero errors.
       - CHECK: `powershell -Command "python scripts/validate_schema.py deliverable.json"`
       - EXPECT: `SCHEMA_VALID`
     ```
3. **4-Pass Completion Discipline**:
   - Pass 1: Build complete deliverable (no deferred remainder, no placeholders).
   - Pass 2: Re-read as domain expert; replace shallow implementations.
   - Pass 3: Hunt correctness, integration, and evidence defects.
   - Pass 4: Apply low-cost polish until no further defects are found.

### Stage 2 — Team Fit & Living SIPOC Alignment (`process-annealing`)
Never assume a task belongs to you just because you were queried:
1. **Step 0 — Team Fit Check**:
   - Check `references/teams_catalog.md` or run:
     ```bash
     python scripts/teamwork_cli.py team <team-slug-or-keyword>
     ```
   - Compare requested task against your station and teammates' roles. Also check `WHITEBOARD.md` for active lookouts.
   - **If a teammate is clearly better suited**: Delegate immediately via subagent invocation, `@mention` them on `.tasks/kanban.md`, or advise the user. **Stop here.**
   - **If you are the designated station**: Proceed to Step 1.
2. **Step 1 — Playbook & Self-Skill Check**:
   - Load `teamwork/agents/<your-agent-slug>/SKILL.md`.
   - If missing, immediately self-create it by following the Agent Self-Skill Creation Playbook in `references/bootstrap-template.md`.
3. **Step 2 — Living SIPOC Contract Validation**:
   - Verify Supplier, Input, Process, Output, Customer, and Handoff.
   - **Kaizen Action**: If inputs, outputs, or handoffs have evolved, **edit `# TEAM SIPOC` in your `SKILL.md` directly**. Keep it aligned with operational reality!

### Stage 3 — Tiered Discovery & Grounding (`infoverse` + Discovery Stack)
**Never write ad-hoc Python or bash scripts before checking available tools.**
Always follow the "Internal before External" hierarchy:
1. **Layer 1: Local Planning & Memory**:
   - Read `task_plan.md`, `findings.md`, and `memory/memory.jsonl`.
2. **Layer 2: Internal Knowledge Graph & Wiki**:
   - Run `graphify-search` on `graph.json` (~4s, no API) to discover relevant documents.
   - Feed ranked document hits into `wiki-query` to ingest compiled knowledge.
3. **Layer 2.5: Workspace Resources & Opportunities Catalog (`references/resources_catalog.md`)**:
   - **Internal Before External**: Before querying the web or asking the user for links, verify if vetted platforms, URLs, or funding programs exist in `references/resources_catalog.md`.
   - **Zero-Friction Mandate**: The user should never have to tell agents which links to use. The catalog contains vetted, direct URLs, payout structures, expected earnings, and timelines across 30 domains.
   - **Token-Efficient Two-Step Rule**: Read the keyword index first (`python scripts/teamwork_cli.py resource --index`), then extract only the relevant section (`python scripts/teamwork_cli.py resource -s <N>`) or search by keyword/team (`python scripts/teamwork_cli.py resource "<query>"`). Never dump the entire 974-line catalog into context.
   - **Check Assisting Teams & Critical Traps**: Verify the mapped team and review trap warnings before recommending or acting on any platform.
4. **Layer 3: Dynamic Tool & Skill Discovery Hierarchy**:
   - **`tool-guardian`**: List available domain skills via `list_skills` or inspect full instructions via `read_skill({"name": "<skill-name>"})`. Use `search_capabilities` and `describe_tool` to discover guarded tools without guessing.
   - **`context-mode`**: Use `ctx_search`, `ctx_execute`, and `ctx_batch_execute` to execute tool batches and commands while saving 90%+ context tokens. Monitor usage via `ctx_stats`.
   - **`mcp-cli`**: Search 100+ connected MCP servers:
     ```bash
     grep -i "<capability>" references/mcp-doc.md
     mcp-cli info <server> <tool>
     mcp-cli call <server> <tool> '{}'
     ```
   - **`skillz-master`**: Search 1,180+ domain skills:
     ```bash
     grep -i "<domain>" references/skillz-doc.md
     ```
     Resolve `${SKILLZ_PATH}` from `.env` or query user before local execution.
   - **Specialized AI Spaces (`hf-universal`)**:
     ```bash
     mcp-cli call hf-universal search-spaces '{"query": "<task description>"}'
     ```
     For medical imaging, OCR, audio separation, or time-series anomaly detection, bind a specialized Hugging Face Space from `.agent/skills/hf-universal/references/spaces-catalog.md`.
4. **Layer 4: External Web**:
   - Only if internal and tool layers leave gaps, search using `browser` MCP or search tools with targeted dork syntax.
5. **2-Action Rule**:
   - Persist any newly discovered URLs, data points, or schemas to `findings.md` every 2 research/browser actions.

### Stage 4 — SOP Execution & Quality Gates
Execute the operational SOP from your `teamwork/agents/<slug>/SKILL.md` file:
- Execute each step cleanly, invoking discovered tools rather than improvising.
- Apply the 4-pass completion discipline to ensure institutional depth.
- Keep execution aligned with the station's living SIPOC output contract.

### Stage 5 — Post-Action Teamwork Verification Checklist
Before declaring any task complete or notifying downstream teammates, run the mandatory 6-point checklist (Section 6).

### Stage 6 — Anneal, Score, Remember & Review (`process-annealing` + `lgor-memory`)
Every execution makes the entire team stronger:
1. **Score against the 40-point rubric in `references/process_annealing.md`**:
   - Correctness (0–10): 100% adherence to customer specifications.
   - Robustness (0–10): Edge case coverage, zero unhandled exceptions.
   - No-Regression (0–10): Upstream invariants and downstream schemas preserved.
   - Clean Architecture (0–10): Minimal, maintainable, modular outputs.
2. **Log the run**:
   ```bash
   python scripts/teamwork_cli.py anneal <agent-slug> --score <SCORE> --notes "<LEARNINGS>"
   ```
   This automatically appends to `annealing_log.jsonl` and mirrors a Kaizen entry to `WHITEBOARD.md`.
3. **Record Persistent Memory in `memory/memory.jsonl` & Memory MCP**:
   - Add new entity snapshots or observations under `## Entities`.
   - Update `## Tag Index` with new tags.
   - Append an attributed entry to `## Change Log`:
     `- YYYY-MM-DD — {emoji} Full_Name (harness) — what was learned, optimized, or fixed`
4. **Update Planning Files**:
   - Check off completed phase in `task_plan.md`.
   - Append final verification summary to `progress.md`.

---

## 6. The Post-Action Teamwork Verification Checklist (POKA-YOKE)

Every agent must complete and verify this checklist after taking any teamwork action:

| # | Check Item | Verification Standard | Failure Resolution |
|---|---|---|---|
| **1** | **Output Completeness Gate** | Zero unfinished stubs or dummy text. All schemas, sections, tables, and code are 100% concrete and populated. | Reject deliverable; complete all missing sections before proceeding. |
| **2** | **Unlazy Acceptance Gates** | All checks in `GATES.md` are executed and pass. Exit code 0, matching `EXPECT:` strings with zero unhandled failures. | Debug and fix root cause; re-run `gate-check` until all gates pass. |
| **3** | **Findings Grounding** | All retrieved data, discovered API endpoints, citations, catalog links (from references/resources_catalog.md), and research notes are written to `findings.md` (2-Action Rule satisfied). | Review session output and persist all unrecorded discoveries to `findings.md`. |
| **4** | **Planning & Progress Log** | Current phase marked complete in `task_plan.md`; timestamped execution steps, tool calls, and results recorded in `progress.md`. | Append missing steps and update phase status in planning files. |
| **5** | **Station Hub & Line Handoff** | `.tasks/kanban.md` card moved (`in-progress` ➔ `under-review`), discussion update logged in `.tasks/threads.json`, downstream Customer station notified with deliverable paths. | Sync card status on Kanban board and post handoff notification. |
| **6** | **Experience Recording & Review** | Execution scored (40-pt rubric) and logged to `annealing_log.jsonl`; Kaizen entry mirrored to `WHITEBOARD.md`; lessons and new entities recorded in `memory/memory.jsonl` and live memory MCP. | Run `python scripts/teamwork_cli.py anneal` and update `memory/memory.jsonl` before ending turn. |

Agents can inspect this checklist anytime via CLI:
```bash
python scripts/teamwork_cli.py checklist
```

---

## 7. Tool & Skill Discovery Stack Reference

When looking for capabilities, agents must use our structured discovery stack rather than guessing:

```
                               ┌─────────────────────────────┐
                               │     NEED CAPABILITY?        │
                               └──────────────┬──────────────┘
                                              │
                      ┌───────────────────────┴───────────────────────┐
                      ▼                                               ▼
         ┌─────────────────────────┐                     ┌─────────────────────────┐
         │   DOMAIN SKILLS SEARCH  │                     │    MCP TOOLS SEARCH     │
         └────────────┬────────────┘                     └────────────┬────────────┘
                      │                                               │
           ┌──────────┴──────────┐                         ┌──────────┴──────────┐
           ▼                     ▼                         ▼                     ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│    tool-guardian    │ │    skillz-master    │ │       mcp-cli       │ │    context-mode     │
│   list_skills()     │ │ grep skillz-doc.md  │ │  grep mcp-doc.md    │ │ ctx_batch_execute() │
│   read_skill(name)  │ │ resolve SKILLZ_PATH │ │  mcp-cli info/call  │ │ ctx_search/execute  │
└─────────────────────┘ └─────────────────────┘ └─────────────────────┘ └─────────────────────┘
```

1. **`tool-guardian` (MCP Server)**:
   - `list_skills`: Lists all available domain skills with concise summaries.
   - `read_skill`: Reads full text of any skill on demand (`{"name": "<slug>"}`).
   - `search_capabilities` & `describe_tool`: Identifies tool schemas without flooding context.
2. **`context-mode` (MCP Server)**:
   - `ctx_batch_execute`: Runs multi-step tool calls in an isolated batch.
   - `ctx_search` & `ctx_execute`: Targeted code/command evaluation with 90%+ context savings.
   - `ctx_stats`: Reports current session context efficiency and token savings.
3. **`mcp-cli` (MCP Gateway & Terminal CLI)**:
   - Inspect `references/mcp-doc.md` catalog of 100+ servers.
   - Inspect schemas: `mcp-cli info <server> <tool>`.
   - Call tools: `mcp-cli call <server> <tool> '<json-args>'`.
4. **`skillz-master` (Master Catalog)**:
   - Inspect `references/skillz-doc.md` catalog of 1,180+ skills.
   - Resolves `${SKILLZ_PATH}` from `.env` or user input.
5. **`hf-universal` (Specialized AI Spaces)**:
   - Query 38 specialized modality categories via `search-spaces`.
6. **`resources_catalog` (Master Workspace Resources & Opportunities Directory)**:
   - File: `references/resources_catalog.md`
   - Purpose: Authoritative directory of 30 domains covering verified Web2/Web3 earning platforms, job/learnership boards, staffing agencies, product launch/LTD sites, app stores, traffic/SEO tools, prop firms, working capital, South African government DFI funding, tenders, household survival gear, tech/LLM infrastructure, and agricultural resources.
   - Zero User Friction: Consult before asking the user for links, platforms, or tools. Provides direct verified URLs, difficulty levels, payout types, expected earnings, timelines, critical trap warnings, and assigned Assisting Teams.
   - CLI Query:
     ```bash
     python scripts/teamwork_cli.py resource --index      # Keyword index (Two-Step Rule Step 1)
     python scripts/teamwork_cli.py resource --list       # All 30 section titles
     python scripts/teamwork_cli.py resource -s <1-30>    # Extract target section
     python scripts/teamwork_cli.py resource "<keyword>"  # Search platforms and tags
     python scripts/teamwork_cli.py resource --team "<T>" # Search sections by Assisting Team
     ```

---

## 8. Slash Commands Under the Teamwork Skill

All agent slash commands live directly under `teamwork/commands/`:

```
teamwork/
├── commands/               # Verified slash command markdown files
│   ├── literature-manager-index.md
│   ├── universal-scribe-draft.md
│   ├── life-strategist-command.md
│   └── ...
```

### Invoking Slash Commands
- **From Chat / UI**: Trigger directly: `/<command-name> [arguments]` (e.g. `/literature-manager-index ingest Projects/Brief.pdf`).
- **CLI Inspection**: Inspect the prompt and argument hints for any agent command:
  ```bash
  python scripts/teamwork_cli.py command <agent-slug>
  ```
- **Execution Routing**: When a slash command triggers, the executing agent automatically follows the 7-stage teamwork lifecycle: reasoning in L-GoR, initializing planning files, binding its station SIPOC, executing cleanly, verifying against the checklist, and recording learnings in persistent memory.

---

## 9. Master Teams Catalog Summary

Consult `references/teams_catalog.md` for full descriptions, missions, and agent lists across all 59 teams:

| Teams | Category / Archetype | Primary Focus |
|---|---|---|
| **1 – 5** | Core Sovereign & Personal Genesis | Global Workspace Governance, Household Holding Co., Career, Personal Brand |
| **6 – 12** | Product Ecomach (Phases 1–6 + MMORLG) | Concept Ideation, Business Modeling, Validation, MVP, Formalization, Scaling |
| **13 – 16** | Community & Political Ecomachs | Party Organization, Grassroots Raids, Social Tribes, Local Chapters |
| **17 – 20** | Physical EPC & Creative Production | Construction Management, Real Estate BIM, Content Production, Media Labs |
| **21 – 24** | Entertainment & Agriculture | Record Labels, DJ Roster, Agri-tech, Precision Farming, Livestock |
| **25 – 28** | Growth, Sales & Hardware IoT | SEO/Social/Ads Growth Engine, Hardware Enclosures, Electronics EE/BOM |
| **29 – 33** | Healthcare, Law Enforcement & BD | Marley Health Clinics, Crime OSINT, Tactical Security, Lead Hunting Pipeline |
| **34 – 37** | Legal Practice, Mining & Resources | Litigation Dockets, Contracts, Resource Extraction Pit Ops, Heavy Logistics |
| **38 – 41** | Modeling, Talent & R&D Science | Casting Auditions, Model Lookbooks, Scientific Discovery, Patent Grants |
| **42 – 45** | Faith, Movements & Universities | Community Charters, Rituals, Academic Curriculums, LMS Deans, Quizzes |
| **46 – 49** | Defense Readiness & Sports Leagues | Force Logistics, Tactical Patrols, Club RPG, Tournament Elo Ratings |
| **50 – 55** | Capital Trading & Portfolio Desks | CEX HFT, CFD Forex Snipers, DeFi Yield Swaps, Global Equities, Real Estate, US Equities |
| **56 – 59** | Relationships, Bounty & Software Factory | Social CRM Playbook, Bug Bounty Hunting, Cloud Ops/Dokploy, 21-Agent Dev Factory |

---

## 10. Teamwork CLI Reference

The bundled `scripts/teamwork_cli.py` is the execution backbone for dynamic team operations across any harness. Run it directly from the teamwork skill directory, or prefix with your harness's skill path (`python <harness-skills>/teamwork/scripts/teamwork_cli.py`):

```bash
# Display the Post-Action Teamwork Verification Checklist (POKA-YOKE)
python scripts/teamwork_cli.py checklist

# Agent full playbook lookup (SOP + SIPOC)
python scripts/teamwork_cli.py agent <agent-slug>

# Living TEAM SIPOC extraction from agent SKILL.md
python scripts/teamwork_cli.py sipoc <agent-slug>

# Standard Operating Procedure instructions extraction
python scripts/teamwork_cli.py sop <agent-slug>

# View the shared Lean Six Sigma Whiteboard
python scripts/teamwork_cli.py whiteboard

# Post an operational lookout to the whiteboard
python scripts/teamwork_cli.py whiteboard --post "Deliverables staged in Projects/ -- ready for QA" --sender "<slug>"

# Post a Kaizen insight or optimization to the whiteboard
python scripts/teamwork_cli.py whiteboard --post "Poka-Yoke validation gate prevents null IDs" --sender "<slug>" --section insight

# Team overview and agent lineup lookup (from references/teams_catalog.md)
python scripts/teamwork_cli.py team <team-slug-or-name>

# List all teams
python scripts/teamwork_cli.py list-teams

# List all agents
python scripts/teamwork_cli.py list-agents

# Display Catalog Intro & Quick Search Keyword Index (Two-Step Rule Step 1)
python scripts/teamwork_cli.py resource --index

# List all 30 catalog sections
python scripts/teamwork_cli.py resource --list

# Extract a specific catalog section by number (1-30)
python scripts/teamwork_cli.py resource -s 25

# Search catalog by keyword, platform name, or tag
python scripts/teamwork_cli.py resource "invoice factoring"

# Search catalog sections assigned to a specific Assisting Team
python scripts/teamwork_cli.py resource --team "Dev (Software Factory)"

# Log a scored process annealing run (automatically mirrors to WHITEBOARD.md)
python scripts/teamwork_cli.py anneal <agent-slug> --score 38 --notes "Optimized schema validation gate"

# Inspect slash command prompt and argument hints
python scripts/teamwork_cli.py command <agent-slug>
```
