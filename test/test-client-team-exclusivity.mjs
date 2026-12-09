// Red/green test for the v0.7.x team-EXCLUSIVITY constraint (strengthening rule):
// An agent assigned to a team must appear ONLY in that team's candidate list and
// must NOT be seen or selectable in any OTHER team card — preventing an agent
// from being added to multiple teams.
//
// Confirmed design:
//   * Assigned agent -> rendered ONLY in its own team's card as a .arp-set-agent-on
//     chip (click removes it).
//   * Unassigned agent (in no team) -> a candidate (.arp-set-agent chip) in EVERY
//     team card (click adds it).
//   * An agent assigned to another team is COMPLETELY HIDDEN from this card.
//   * STALE-DUPLICATE failure mode: if a saved teams array ever holds the same
//     slug in two teams (pre-fix bad state), first-team-by-array-order wins — the
//     agent renders as assigned only in that team and is hidden from the rest.
//
// Renders the TeamsPanel from the built client bundle under a mocked loader ctx,
// seeds React.useState for TeamsPanel's hook order, and walks the tree grouping
// chips under their owning .arp-set-card. Scenario-driven: each scenario spins up
// its own fake-react + ctx so seeds can differ.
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

// Render the TeamsPanel with the given agents + teams; return [{name, chips:[{name,on}]}].
async function renderPanel(agents, teams) {
  const SEED = [agents, teams, null, null, {}]; // agents,teams,err,msg,collapsed
  const stage = mkdtempSync(path.join(tmpdir(), "arp-excl-test-"));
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
  // Cache-bust the import so re-importing the bundle re-runs its loader effect
  // (Node caches module URLs by default; each scenario needs a fresh registration).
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
  const cards = [];
  let cur = null;
  function walk(node) {
    if (!node) return;
    if (typeof node === "string" || typeof node === "number") return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.__portal) { walk(node.el); return; }
    const p = node.props || {};
    const className = typeof p.className === "string" ? p.className : "";
    if (hasClass(className, "arp-set-card")) { cur = { name: "", chips: [] }; cards.push(cur); }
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
  return cards;
}

let failed = false;
const check = (cond, msg) => { if (!cond) { failed = true; console.error("RED \u2014 " + msg); } };

const E = "\u{1F680}";
const agents = [
  { slug: "alpha", name: "Alpha", emoji: E, description: "d", usecase: "u", division: "Team A" },
  { slug: "beta", name: "Beta", emoji: "\u{1F4BB}", description: "d", usecase: "u", division: "Other" },
  { slug: "gamma", name: "Gamma", emoji: "\u{1F916}", description: "d", usecase: "u", division: "Other" },
];

// ---- Scenario 1: clean state (alpha only in Team A) ----
{
  const cards = await renderPanel(agents, [
    { id: "a", name: "Team A", agents: ["alpha"] },
    { id: "b", name: "Team B", agents: [] },
  ]);
  check(cards.length === 2, "clean: expected 2 team cards, got " + cards.length);
  const cardA = cards.find((c) => c.name === "Team A");
  const cardB = cards.find((c) => c.name === "Team B");
  check(!!cardA && !!cardB, "clean: Team A/B card missing");
  if (cardA && cardB) {
    check(cardA.chips.some((ch) => ch.name === "Alpha" && ch.on), "clean: Alpha should be an assigned chip in Team A");
    check(cardB.chips.every((ch) => ch.name !== "Alpha"), "clean: Alpha (assigned to Team A) appears in Team B's card");
    check(cardA.chips.some((ch) => ch.name === "Beta" && !ch.on), "clean: Beta should be a candidate in Team A");
    check(cardB.chips.some((ch) => ch.name === "Beta" && !ch.on), "clean: Beta should be a candidate in Team B");
    check(cardA.chips.some((ch) => ch.name === "Gamma" && !ch.on), "clean: Gamma should be a candidate in Team A");
    check(cardB.chips.some((ch) => ch.name === "Gamma" && !ch.on), "clean: Gamma should be a candidate in Team B");
    const alphaCards = cards.filter((c) => c.chips.some((ch) => ch.name === "Alpha")).length;
    check(alphaCards === 1, "clean: Alpha appears in " + alphaCards + " cards, expected exactly 1");
  }
}

// ---- Scenario 2: STALE DUPLICATE (alpha in BOTH Team A and Team B) ----
// Failure-mode guard: first-team-by-array-order wins -> Alpha renders as assigned
// only in Team A; it is hidden from Team B (no duplicate render).
{
  const cards = await renderPanel(agents, [
    { id: "a", name: "Team A", agents: ["alpha"] },
    { id: "b", name: "Team B", agents: ["alpha"] },
  ]);
  const cardA = cards.find((c) => c.name === "Team A");
  const cardB = cards.find((c) => c.name === "Team B");
  check(!!cardA && !!cardB, "stale: Team A/B card missing");
  if (cardA && cardB) {
    check(cardA.chips.some((ch) => ch.name === "Alpha" && ch.on), "stale: Alpha should be an assigned chip in Team A");
    check(cardB.chips.every((ch) => ch.name !== "Alpha"), "stale: Alpha (first-team-wins) must NOT duplicate into Team B");
    const alphaCards = cards.filter((c) => c.chips.some((ch) => ch.name === "Alpha")).length;
    check(alphaCards === 1, "stale: Alpha appears in " + alphaCards + " cards, expected exactly 1 (first-team-wins)");
  }
}

if (failed) process.exit(1);
console.log("GREEN \u2014 team exclusivity: an assigned agent appears only in its own team card; unassigned agents are candidates everywhere; stale duplicates resolve by first-team-wins");
