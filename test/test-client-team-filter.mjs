// Red/green test for the v0.7.3 Agent Teams settings behaviors:
//   1) TEAM CARDS DEFAULT COLLAPSED — a team's agent chips are hidden (card has
//      .arp-set-card-collapsed) unless the user expands it to edit.
//   2) TEAM-NAME FILTER — a separate team search box narrows which team CARDS are
//      shown, matching on team name (case-insensitive). Matching teams STAY
//      collapsed (no auto-expand). Clearing restores all team cards.
//   3) The v0.7.2 AGENT search filter still works independently (narrows agent
//      chips within the displayed team cards).
//
// Renders the TeamsPanel from the built client bundle under a mocked loader ctx,
// seeds React.useState (TeamsPanel hook order incl. the new teamSearch), and walks
// the tree grouping chips + collapse state under their owning .arp-set-card.
import { pathToFileURL } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import path from "node:path";

const nodeRequire = createRequire(import.meta.url);
const pkg = path.dirname(new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const clientPath = path.join(pkg, "lib", "client.js");

function hasClass(className, token) {
  return typeof className === "string" && className.split(/\s+/).includes(token);
}

// Render the TeamsPanel with the given agents/teams/collapsed/agentSearch/teamSearch.
// Returns { cards: [{name, collapsed, chips:[{name,on}]}], classNames }.
async function renderPanel(agents, teams, collapsed, agentSearch, teamSearch) {
  const SEED = [agents, teams, null, null, collapsed, agentSearch, teamSearch];
  const stage = mkdtempSync(path.join(tmpdir(), "arp-teamfilter-test-"));
  mkdirSync(path.join(stage, "node_modules", "react"), { recursive: true });
  mkdirSync(path.join(stage, "node_modules", "react-dom"), { recursive: true });
  writeFileSync(path.join(stage, "node_modules", "react", "package.json"), JSON.stringify({ name: "react", main: "index.js" }));
  writeFileSync(path.join(stage, "node_modules", "react-dom", "package.json"), JSON.stringify({ name: "react-dom", main: "index.js" }));
  writeFileSync(path.join(stage, "node_modules", "react", "index.js"),
    `const SEED = ${JSON.stringify(SEED)};\n` +
    `let idx = 0;\n` +
    `module.exports = {\n` +
    `  useState: (init) => { const s = idx < SEED.length ? SEED[idx++] : undefined; return [s !== undefined ? s : init, () => {}]; },\n` +
    `  useEffect: () => {}, useCallback: (fn) => fn, useRef: () => ({ current: null }),\n` +
    `  createElement: (type, props, ...children) => { const node = { type, props: props ?? {}, children }; return typeof type === "function" ? type(node.props) : node; },\n` +
    `};\n`);
  writeFileSync(path.join(stage, "node_modules", "react-dom", "index.js"),
    `module.exports = { createPortal: (el, target) => ({ __portal: true, el, target }) };\n`);

  let def = null;
  globalThis.document = { querySelector: () => null, createElement: () => ({ dataset: {}, textContent: "" }), head: { appendChild: () => {} }, body: {} };
  globalThis.window = { __ModuleLoader__: { load: (d) => { def = d; } } };
  await import(pathToFileURL(clientPath).href + "?t=" + Date.now() + "-" + Math.random());
  if (!def || def.id !== "dsh-custom-agents") throw new Error("bundle did not register: " + def && def.id);
  const mod = def.factory((spec) => {
    if (spec === "react") return nodeRequire(path.join(stage, "node_modules", "react"));
    if (spec === "react-dom") return nodeRequire(path.join(stage, "node_modules", "react-dom"));
    throw new Error("unexpected require: " + spec);
  });

  let injectedComp = null;
  const remoteNs = { getState: async () => ({ ok: true, value: { agents: [], commands: [], ready: true } }), getTeams: async () => ({ ok: true, value: [] }) };
  const ctx = {
    get: (k) => (k === "remote" ? { $mount: async () => () => {} } : { registerSource: () => () => {} }),
    reflect: { get: (k) => (k === "remote.agentRoster" ? remoteNs : undefined) },
    effect: (fn) => { const r = fn(); if (r && typeof r.then === "function") r.then(() => {}); return r; },
    slots: { inject: (slot, f) => { const r = f(); if (slot === "settings.section") injectedComp = r && r.comp; }, register: (_opts, comp) => ({ comp }) },
    sessions: { list: { getSnapshot: () => ({ current: "s1", byId: { s1: { cwd: "/w" } } }) } },
  };
  mod.apply(ctx);
  if (!injectedComp) throw new Error("no settings.section slot component captured");

  const tree = injectedComp();
  const classNames = [];
  const labels = [];
  const cards = [];
  let cur = null;
  function gatherText(n) {
    let out = "";
    const acc = (x) => {
      if (typeof x === "string" || typeof x === "number") { out += String(x); return; }
      if (Array.isArray(x)) { x.forEach(acc); return; }
      if (x && x.children) acc(x.children);
    };
    acc(n);
    return out;
  }
  function walk(node) {
    if (!node) return;
    if (typeof node === "string" || typeof node === "number") return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.__portal) { walk(node.el); return; }
    const p = node.props || {};
    const className = typeof p.className === "string" ? p.className : "";
    if (className) classNames.push(className);
    if (hasClass(className, "arp-set-search-label")) labels.push(gatherText(node).trim());
    if (hasClass(className, "arp-set-card")) { cur = { name: "", collapsed: hasClass(className, "arp-set-card-collapsed"), chips: [] }; cards.push(cur); }
    if (cur && hasClass(className, "arp-set-name")) cur.name = p.value;
    if (cur && hasClass(className, "arp-set-agent")) {
      const texts = [];
      const gather = (n) => {
        if (typeof n === "string" || typeof n === "number") { texts.push(String(n)); return; }
        if (Array.isArray(n)) { n.forEach(gather); return; }
        if (n && n.children) gather(n.children);
      };
      const c = node.children;
      if (Array.isArray(c)) c.forEach(gather); else gather(c);
      const name = texts.join("").trim().replace(/^\S+\s+/, "");
      cur.chips.push({ name, on: hasClass(className, "arp-set-agent-on") });
    }
    const c = node.children;
    if (Array.isArray(c)) c.forEach(walk); else walk(c);
    if (hasClass(className, "arp-set-card")) cur = null;
  }
  walk(tree);
  return { cards, classNames, labels };
}

let failed = false;
const check = (cond, msg) => { if (!cond) { failed = true; console.error("RED \u2014 " + msg); } };

const E = "\u{1F680}";
const agents = [
  { slug: "alpha", name: "Alpha", emoji: E, description: "booking", usecase: "u" },
  { slug: "gamma", name: "Gamma", emoji: "\u{1F916}", description: "sales", usecase: "u" },
];

// ---- Scenario A: default collapsed ----
{
  const { cards } = await renderPanel(agents, [
    { id: "a", name: "Team Alpha", agents: ["alpha"] },
    { id: "b", name: "Team Gamma", agents: [] },
  ], {}, "", "");
  check(cards.length === 2, "default-collapsed: expected 2 team cards, got " + cards.length);
  const cardA = cards.find((c) => c.name === "Team Alpha");
  const cardB = cards.find((c) => c.name === "Team Gamma");
  check(!!cardA && cardA.collapsed, "default-collapsed: Team Alpha should be collapsed by default");
  check(!!cardB && cardB.collapsed, "default-collapsed: Team Gamma should be collapsed by default");
}

// ---- Scenario B: team-name filter narrows the rendered cards ----
{
  const { cards } = await renderPanel(agents, [
    { id: "a", name: "Team Alpha", agents: ["alpha"] },
    { id: "b", name: "Team Gamma", agents: [] },
    { id: "c", name: "Team Beta", agents: [] },
  ], {}, "", "beta"); // team filter matches "Team Beta"
  check(cards.length === 1, "team-filter 'beta': expected only 1 card, got " + cards.length);
  check(cards[0] && cards[0].name === "Team Beta", "team-filter 'beta': should show Team Beta only");
  if (cards[0]) check(cards[0].collapsed, "team-filter 'beta': matching Team Beta should STAY collapsed (no auto-expand)");
}

// ---- Scenario C: team filter no-match renders no cards ----
{
  const { cards } = await renderPanel(agents, [
    { id: "a", name: "Team Alpha", agents: [] },
  ], {}, "", "zzz");
  check(cards.length === 0, "team-filter 'zzz': expected 0 cards, got " + cards.length);
}

// ---- Scenario D: agent search still works independently (chips within shown cards) ----
{
  const { cards, classNames } = await renderPanel(agents, [
    { id: "a", name: "Team Alpha", agents: ["alpha"] },
    { id: "b", name: "Team Gamma", agents: [] },
  ], {}, "gamma", ""); // agent search "gamma", no team filter
  check(classNames.some((c) => hasClass(c, "arp-set-teamsearch")), "team search box (.arp-set-teamsearch) is missing");
  check(cards.length === 2, "agent-search independent: expected 2 cards, got " + cards.length);
  const cardA = cards.find((c) => c.name === "Team Alpha");
  if (cardA) {
    check(cardA.chips.some((ch) => ch.name === "Gamma" && !ch.on), "agent-search 'gamma': Gamma candidate should show in Team Alpha");
    check(cardA.chips.every((ch) => ch.name !== "Alpha"), "agent-search 'gamma': non-matching assigned Alpha should be filtered out");
  }
}

// ---- Scenario E: the two search boxes are clearly labeled (discoverability) ----
{
  const { classNames, labels } = await renderPanel(agents, [
    { id: "a", name: "Team Alpha", agents: [] },
  ], {}, "", "");
  // The agent box and the team box must each carry a visible, distinct label so a
  // user never types a team name into the agent search by mistake.
  check(classNames.some((c) => hasClass(c, "arp-set-teamsearch")), "discoverability: team search box (.arp-set-teamsearch) is missing");
  const hasAgentLabel = labels.some((t) => /agent/i.test(t));
  const hasTeamLabel = labels.some((t) => /team/i.test(t));
  check(hasAgentLabel, "discoverability: the AGENT search box needs a visible label (found labels: " + JSON.stringify(labels) + ")");
  check(hasTeamLabel, "discoverability: the TEAM search box needs a visible label (found labels: " + JSON.stringify(labels) + ")");
  check(hasAgentLabel && hasTeamLabel && labels.length >= 2, "discoverability: need BOTH agent+team labels present (found: " + JSON.stringify(labels) + ")");
}

if (failed) process.exit(1);
console.log("GREEN \u2014 team cards default collapsed; team-name filter narrows cards (matching teams stay collapsed); agent filter independent; both search boxes labeled");
