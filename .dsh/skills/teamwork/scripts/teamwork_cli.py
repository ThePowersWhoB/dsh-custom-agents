"""
teamwork_cli.py — Assembly Line & SOP Resolution Engine for Ecomach Teams

Provides instant lookup and runtime resolution of agents, living SIPOC contracts,
Standard Operating Procedures (SOPs), slash commands, team structures, and shared
Lean Six Sigma Whiteboard notes.
Self-contained entirely within the teamwork skill (no external dependencies on team.md).
"""

import os
import sys
import re
import json
import argparse
from datetime import datetime

# Ensure utf-8 output on Windows consoles
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
TEAMWORK_DIR = os.path.dirname(SCRIPT_DIR)
AGENTS_DIR = os.path.join(TEAMWORK_DIR, "agents")
COMMANDS_DIR = os.path.join(TEAMWORK_DIR, "commands")
REFERENCES_DIR = os.path.join(TEAMWORK_DIR, "references")
WHITEBOARD_PATH = os.path.join(TEAMWORK_DIR, "WHITEBOARD.md")
TEAMS_CATALOG_PATH = os.path.join(REFERENCES_DIR, "teams_catalog.md")
RESOURCES_CATALOG_PATH = os.path.join(REFERENCES_DIR, "resources_catalog.md")
ANNEAL_LOG_PATH = os.path.join(TEAMWORK_DIR, "annealing_log.jsonl")


def clean_slug(slug):
    """Normalize agent slug by removing leading @ if present."""
    if slug.startswith("@"):
        return slug[1:].strip()
    return slug.strip()


def get_agent_skill_path(slug):
    """Get the path to an agent's SKILL.md."""
    c_slug = clean_slug(slug)
    path = os.path.join(AGENTS_DIR, c_slug, "SKILL.md")
    return path if os.path.isfile(path) else None


def load_agent_skill(slug):
    """Load the content of an agent's dedicated SKILL.md."""
    path = get_agent_skill_path(slug)
    if not path:
        return None
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def extract_sipoc(skill_text):
    """Extract the # TEAM SIPOC section from an agent's skill markdown."""
    pattern = r"(#+\s+TEAM\s+SIPOC.*?)(?=\n#+\s+[A-Z]|\n---\s*\n|\Z)"
    match = re.search(pattern, skill_text, re.DOTALL | re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return "No TEAM SIPOC section found in agent SKILL.md."


def extract_sop(skill_text):
    """Extract the Standard Operating Procedure instructions from an agent's skill markdown."""
    pattern = r"(#+\s+INSTRUCTIONS.*?)(?=\n---\s*\n##\s+🏗️|\Z)"
    match = re.search(pattern, skill_text, re.DOTALL | re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return skill_text.strip()


def load_teams_catalog():
    """Load references/teams_catalog.md."""
    if not os.path.isfile(TEAMS_CATALOG_PATH):
        return ""
    with open(TEAMS_CATALOG_PATH, "r", encoding="utf-8") as f:
        return f.read()


def list_teams_from_catalog():
    """Extract all teams from teams_catalog.md."""
    text = load_teams_catalog()
    teams = []
    # Match: ### Team 1: 👑 The Global ecomach Workspace (`global-workspace-genesis`)
    pattern = r"###\s+Team\s+(\d+):\s*(.+?)\s*\(`([^`]+)`\)"
    for m in re.finditer(pattern, text):
        teams.append({
            "number": int(m.group(1)),
            "title": m.group(2).strip(),
            "slug": m.group(3).strip()
        })
    return teams


def find_team_in_catalog(query):
    """Find a specific team's section in teams_catalog.md."""
    text = load_teams_catalog()
    q = query.strip().lower()
    pattern = r"(###\s+Team\s+\d+:[^\n]+)(.*?)(?=\n###\s+Team\s+\d+:|\n##\s+|\Z)"
    for m in re.finditer(pattern, text, re.DOTALL):
        header = m.group(1).strip()
        body = m.group(2).strip()
        full = f"{header}\n\n{body}"
        if q in header.lower() or q in body.lower():
            return full
    return None


def load_resources_catalog():
    """Load references/resources_catalog.md."""
    if not os.path.isfile(RESOURCES_CATALOG_PATH):
        return ""
    with open(RESOURCES_CATALOG_PATH, "r", encoding="utf-8") as f:
        return f.read()


def get_resources_index():
    """Extract Catalog Intro & Quick Search Keyword Index (stops before Section 1)."""
    text = load_resources_catalog()
    if not text:
        return "❌ resources_catalog.md not found in references/"
    m = re.search(r"(.*?)(?=\n##\s+[^\n]*?\b1\.\s+[A-Z])", text, re.DOTALL)
    if m:
        return m.group(1).strip()
    return text[:2500].strip()


def list_resource_sections():
    """List all 30 sections in resources_catalog.md."""
    text = load_resources_catalog()
    sections = []
    pattern = r"(?:^|\n)##\s+[^\n]*?\b(\d+)\.\s+([^\n]+)"
    for m in re.finditer(pattern, text):
        sections.append((int(m.group(1)), m.group(2).strip()))
    return sections


def get_resource_section(sec_num):
    """Extract a specific numbered section from resources_catalog.md."""
    text = load_resources_catalog()
    pattern = rf"(?:^|\n)(##\s+[^\n]*?\b{sec_num}\.\s+[^\n]+)(.*?)(?=\n##\s+[^\n]*?\b\d+\.\s+[A-Z]|\Z)"
    m = re.search(pattern, text, re.DOTALL)
    if m:
        header = m.group(1).strip()
        body = m.group(2).strip()
        return f"{header}\n\n{body}"
    return None


def search_resources_catalog(query, team_only=False):
    """Search resources_catalog.md for a keyword, platform, tag, or team."""
    text = load_resources_catalog()
    q = query.strip().lower()
    pattern = r"(?:^|\n)(##\s+[^\n]*?\b\d+\.\s+[^\n]+)(.*?)(?=\n##\s+[^\n]*?\b\d+\.\s+[A-Z]|\Z)"
    matches = []
    for m in re.finditer(pattern, text, re.DOTALL):
        header = m.group(1).strip()
        body = m.group(2).strip()
        full = f"{header}\n\n{body}"
        if team_only:
            team_match = re.search(r"\*\s+\*\*Assisting Teams\*\*:\s*([^\n]+)", body, re.IGNORECASE)
            if team_match and q in team_match.group(1).lower():
                matches.append(full)
        else:
            if q in header.lower() or q in body.lower():
                matches.append(full)
    return matches


def list_agents_from_catalog():
    """Extract all agents across teams from teams_catalog.md."""
    text = load_teams_catalog()
    agents = []
    seen = set()
    pattern = r"`@([a-zA-Z0-9_\-]+)`"
    for m in re.finditer(pattern, text):
        slug = m.group(1).strip()
        if slug not in seen:
            seen.add(slug)
            agents.append(slug)
    # Also include any agent directories present on disk
    if os.path.isdir(AGENTS_DIR):
        for slug in os.listdir(AGENTS_DIR):
            if os.path.isdir(os.path.join(AGENTS_DIR, slug)) and slug not in seen:
                seen.add(slug)
                agents.append(slug)
    agents.sort()
    return agents


def find_agent_commands(slug):
    """Find slash command markdown files for an agent."""
    c_slug = clean_slug(slug)
    results = []
    if not os.path.isdir(COMMANDS_DIR):
        return results

    prefix = f"{c_slug}-"
    for fname in os.listdir(COMMANDS_DIR):
        if fname.startswith(prefix) or fname.startswith(c_slug):
            path = os.path.join(COMMANDS_DIR, fname)
            if os.path.isfile(path):
                with open(path, "r", encoding="utf-8") as f:
                    results.append((fname, f.read().strip()))
    return results


def read_whiteboard():
    """Read the Lean Six Sigma whiteboard content."""
    if not os.path.isfile(WHITEBOARD_PATH):
        return "Whiteboard is currently empty."
    with open(WHITEBOARD_PATH, "r", encoding="utf-8") as f:
        return f.read()


def post_to_whiteboard(sender, note, section="lookout"):
    """Post an entry to WHITEBOARD.md."""
    c_sender = clean_slug(sender)
    now_date = datetime.now().strftime("%Y-%m-%d")

    if not os.path.isfile(WHITEBOARD_PATH):
        base_content = "# 📋 Teamwork Lean Six Sigma Whiteboard\n\n---\n\n## 🎯 Active Assembly Line Lookouts & Handoff Notices\n\n---\n\n## 🌀 Continuous Process Annealing (Kaizen Log)\n\n---\n\n## 💡 Shared Team Insights & SOP/SIPOC Optimizations\n"
        with open(WHITEBOARD_PATH, "w", encoding="utf-8") as f:
            f.write(base_content)

    with open(WHITEBOARD_PATH, "r", encoding="utf-8") as f:
        content = f.read()

    if section == "lookout":
        entry = f"\n### [{now_date}] @{c_sender} Lookout\n- {note}\n"
        target_header = "## 🎯 Active Assembly Line Lookouts & Handoff Notices"
    elif section == "kaizen":
        entry = f"\n- **[{now_date}] @{c_sender}**: {note}\n"
        target_header = "## 🌀 Continuous Process Annealing (Kaizen Log)"
    else:
        entry = f"\n- **[{now_date}] @{c_sender}**: {note}\n"
        target_header = "## 💡 Shared Team Insights & SOP/SIPOC Optimizations"

    if target_header in content:
        idx = content.find(target_header) + len(target_header)
        new_content = content[:idx] + "\n" + entry + content[idx:]
    else:
        new_content = content + f"\n\n{target_header}\n{entry}"

    with open(WHITEBOARD_PATH, "w", encoding="utf-8") as f:
        f.write(new_content)


def print_checklist():
    """Print the Post-Action Teamwork Verification Checklist."""
    checklist_text = """
================================================================================
📋 POST-ACTION TEAMWORK VERIFICATION CHECKLIST (POKA-YOKE ERROR-PROOFING)
================================================================================
Run this checklist after EVERY action on the team assembly line:

[ ] 1. OUTPUT COMPLETENESS GATE (Zero Unfinished Stubs)
    - Verification: Zero placeholders (no unfinished markers or stub text).
    - Status: All schemas, sections, tables, and code are 100% concrete.
    - Failure Resolution: Reject deliverable; complete missing parts immediately.

[ ] 2. UNLAZY ACCEPTANCE GATES (GATES.md)
    - Verification: All runnable checks in GATES.md executed and pass (exit 0).
    - Status: Command output matches EXPECT: tokens with zero unhandled failures.
    - Failure Resolution: Fix root cause and re-run gate-check until all pass.

[ ] 3. FINDINGS & GROUNDING (findings.md)
    - Verification: 2-Action Rule satisfied.
    - Status: All discovered facts, API endpoints, and schemas persisted.
    - Failure Resolution: Write unrecorded discoveries to findings.md now.

[ ] 4. PLANNING & PROGRESS LOG (task_plan.md + progress.md)
    - Verification: Current task_plan.md phase marked complete.
    - Status: progress.md updated with timestamped actions and test results.
    - Failure Resolution: Append missing steps and update status on disk.

[ ] 5. STATION HUB & ASSEMBLY LINE HANDOFF
    - Verification: .tasks/kanban.md card moved (in-progress -> under-review).
    - Status: Discussion note posted to .tasks/threads.json; customer notified.
    - Failure Resolution: Update Kanban card and notify downstream station.

[ ] 6. EXPERIENCE RECORDING & ANNEALING REVIEW
    - Verification: 40-pt rubric score logged via teamwork_cli.py anneal.
    - Status: Kaizen entry on WHITEBOARD.md; memory/memory.jsonl updated with learnings.
    - Failure Resolution: Score execution and record persistent lessons in memory.
================================================================================
"""
    print(checklist_text.strip())


def log_annealing_run(agent_slug, score, max_score, notes, status="PASS"):
    """Append a scored run to annealing_log.jsonl and mirror to Whiteboard."""
    c_slug = clean_slug(agent_slug)
    entry = {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "agent": c_slug,
        "score": score,
        "max_score": max_score,
        "status": status,
        "notes": notes
    }
    with open(ANNEAL_LOG_PATH, "a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")

    # Mirror to Whiteboard Kaizen section
    kaizen_note = f"Score: {score}/{max_score} ({status}) ➔ {notes}"
    post_to_whiteboard(c_slug, kaizen_note, section="kaizen")

    return ANNEAL_LOG_PATH


def main():
    parser = argparse.ArgumentParser(description="Teamwork CLI — Dynamic Assembly Line, SIPOC & Whiteboard Engine")
    subparsers = parser.add_subparsers(dest="subcommand", help="Subcommand to execute")

    # Agent full lookup (SKILL.md)
    p_agent = subparsers.add_parser("agent", help="Lookup an agent's full playbook, living SIPOC, and SOP")
    p_agent.add_argument("slug", help="Agent handle or slug (e.g. 2257-compliance-officer)")

    # Skill SOP file lookup
    p_skill = subparsers.add_parser("skill", help="Read dedicated agent SOP skill file from teamwork/agents/<slug>/SKILL.md")
    p_skill.add_argument("slug", help="Agent handle or slug")

    # SOP lookup
    p_sop = subparsers.add_parser("sop", help="Extract only the Standard Operating Procedure for an agent")
    p_sop.add_argument("slug", help="Agent handle or slug")

    # SIPOC lookup
    p_sipoc = subparsers.add_parser("sipoc", help="Extract the living TEAM SIPOC from the agent's SKILL.md")
    p_sipoc.add_argument("slug", help="Agent handle or slug")

    # Command lookup
    p_cmd = subparsers.add_parser("command", help="Extract slash command(s) for an agent")
    p_cmd.add_argument("slug", help="Agent handle or slug")

    # Team lookup
    p_team = subparsers.add_parser("team", help="Lookup team overview and lineup from references/teams_catalog.md")
    p_team.add_argument("query", help="Team slug, number, or keyword (e.g. global-workspace-genesis)")

    # List teams
    subparsers.add_parser("list-teams", help="List all 59 teams in the catalog")

    # List agents
    subparsers.add_parser("list-agents", help="List all 415 agents in the catalog")

    # Resource catalog lookup
    p_res = subparsers.add_parser("resource", aliases=["catalog", "resources"], help="Lookup platforms, tools, and links in references/resources_catalog.md")
    p_res.add_argument("query", nargs="?", default="", help="Keyword, platform, tag, or team to search for")
    p_res.add_argument("--index", action="store_true", help="Print Catalog Intro & Quick Search Keyword Index (Two-Step Rule Step 1)")
    p_res.add_argument("--list", action="store_true", help="List all 30 catalog sections")
    p_res.add_argument("-s", "--section", type=int, default=None, help="Extract a specific section by number (1-30)")
    p_res.add_argument("-t", "--team", default="", help="Search sections assigned to a specific Assisting Team")

    # Whiteboard
    p_wb = subparsers.add_parser("whiteboard", help="Inspect or post to the shared Lean Six Sigma Whiteboard")
    p_wb.add_argument("--post", help="Post an operational lookout or insight to the whiteboard")
    p_wb.add_argument("--sender", default="agent", help="Agent slug posting the note")
    p_wb.add_argument("--section", choices=["lookout", "kaizen", "insight"], default="lookout", help="Whiteboard section")

    # Checklist
    subparsers.add_parser("checklist", help="Display the Post-Action Teamwork Verification Checklist (Poka-Yoke)")

    # Anneal logging
    p_anneal = subparsers.add_parser("anneal", help="Log a scored process annealing run")
    p_anneal.add_argument("slug", help="Agent slug")
    p_anneal.add_argument("--score", type=int, required=True, help="Score achieved (e.g. 35)")
    p_anneal.add_argument("--max", type=int, default=40, help="Maximum score (default 40)")
    p_anneal.add_argument("--status", default="PASS", help="Run status (PASS/FAIL/DISCARD)")
    p_anneal.add_argument("--notes", default="", help="Annealing notes, gap identified, or fix applied")

    args = parser.parse_args()

    if not args.subcommand:
        parser.print_help()
        sys.exit(0)

    if args.subcommand in ("agent", "skill"):
        skill_text = load_agent_skill(args.slug)
        if skill_text:
            print(skill_text)
        else:
            print(f"❌ Agent '@{clean_slug(args.slug)}' skill not found in teamwork/agents/{clean_slug(args.slug)}/SKILL.md", file=sys.stderr)
            sys.exit(1)

    elif args.subcommand == "sop":
        skill_text = load_agent_skill(args.slug)
        if skill_text:
            print(extract_sop(skill_text))
        else:
            print(f"❌ Agent '@{clean_slug(args.slug)}' skill not found in teamwork/agents/{clean_slug(args.slug)}/SKILL.md", file=sys.stderr)
            sys.exit(1)

    elif args.subcommand == "sipoc":
        skill_text = load_agent_skill(args.slug)
        if skill_text:
            print(extract_sipoc(skill_text))
        else:
            print(f"❌ Agent '@{clean_slug(args.slug)}' skill not found in teamwork/agents/{clean_slug(args.slug)}/SKILL.md", file=sys.stderr)
            sys.exit(1)

    elif args.subcommand == "command":
        cmds = find_agent_commands(args.slug)
        if cmds:
            for fname, body in cmds:
                print(f"=== {fname} ===\n{body}\n")
        else:
            print(f"ℹ️ No slash commands found for '@{clean_slug(args.slug)}' in teamwork/commands/")

    elif args.subcommand == "team":
        team_block = find_team_in_catalog(args.query)
        if team_block:
            print(team_block)
        else:
            print(f"❌ Team matching '{args.query}' not found in references/teams_catalog.md", file=sys.stderr)
            sys.exit(1)

    elif args.subcommand == "list-teams":
        teams = list_teams_from_catalog()
        print(f"📋 Master Ecomach Teams Catalog ({len(teams)} Teams):\n")
        for t in teams:
            print(f"  [{t['number']:2d}] {t['slug']:<48} | {t['title']}")

    elif args.subcommand == "list-agents":
        agents = list_agents_from_catalog()
        print(f"🤖 Master Ecomach Agents Catalog ({len(agents)} Agents):\n")
        for a in agents:
            print(f"  @{a}")

    elif args.subcommand in ("resource", "catalog", "resources"):
        if args.index:
            print(get_resources_index())
        elif args.list:
            secs = list_resource_sections()
            print(f"🧭 Workspace Resources & Opportunities Directory ({len(secs)} Sections):\n")
            for num, title in secs:
                print(f"  [{num:2d}] {title}")
        elif args.section is not None:
            sec_text = get_resource_section(args.section)
            if sec_text:
                print(sec_text)
            else:
                print(f"❌ Section {args.section} not found in references/resources_catalog.md", file=sys.stderr)
                sys.exit(1)
        elif args.team:
            matches = search_resources_catalog(args.team, team_only=True)
            if matches:
                print(f"Found {len(matches)} section(s) assigned to team '{args.team}':\n")
                for sec in matches:
                    print(sec)
                    print("\n" + "="*80 + "\n")
            else:
                print(f"❌ No sections found matching team '{args.team}'", file=sys.stderr)
                sys.exit(1)
        elif args.query:
            matches = search_resources_catalog(args.query)
            if matches:
                print(f"Found {len(matches)} section(s) matching '{args.query}':\n")
                for sec in matches:
                    print(sec)
                    print("\n" + "="*80 + "\n")
            else:
                print(f"❌ No sections or platforms matching '{args.query}' found in resources_catalog.md", file=sys.stderr)
                sys.exit(1)
        else:
            print(get_resources_index())

    elif args.subcommand == "whiteboard":
        if args.post:
            post_to_whiteboard(args.sender, args.post, section=args.section)
            print(f"✅ Posted note to teamwork/WHITEBOARD.md under [{args.section}]")
        else:
            print(read_whiteboard())

    elif args.subcommand == "checklist":
        print_checklist()

    elif args.subcommand == "anneal":
        log_file = log_annealing_run(args.slug, args.score, args.max, args.notes, args.status)
        print(f"✅ Annealing run logged for @{clean_slug(args.slug)} ({args.score}/{args.max}) → {log_file}")
        print("   Mirrored Kaizen entry to teamwork/WHITEBOARD.md")


if __name__ == "__main__":
    main()
