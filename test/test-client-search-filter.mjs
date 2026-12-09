// Red/green test for the v0.7.2 Agent Teams SEARCH FILTER:
// A single global search box at the top of the Agent Teams settings panel that
// narrows, per team card, BOTH the assigned `.arp-set-agent-on` remove-chips AND
// the unassigned `.arp-set-agent` add-candidates by slug/name/description.
//
// Confirmed design (v0.7.2):
//   * One global search box at the top.
//   * It filters BOTH assigned .on chips and unassigned candidate chips.
//   * v0.7.1 EXCLUSIVITY is PRESERVED: an agent assigned to Team A is never a
//     selectable candidate in Team B even when it matches the query — it only
//     appears in Team A (its "right team").
//
// Renders the TeamsPanel from the built client bundle under a mocked loader ctx,
// seeds React.useState (TeamPanel hook order incl. the new search query), and
// walks the tree grouping chips under their owning .arp-set-card.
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

// Render the TeamsPanel with the given agents + teams + search query; return
// { cards: [{name,chips:[{name,on}]}], classNames }.
async function renderPanel(agents, teams, query) {
  const SEED = [agents, teams, null, null, {}, query]; // agents,teams,err,msg,collapsed,search
  const stage = mkdtempSync(path.join(tmpdir(), "arp-search-test-"));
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
  const cards = [];
  let cur = null;
  function walk(node) {
    if (!node) return;
    if (typeof node === "string" || typeof node === "number") return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.__portal) { walk(node.el); return; }
    const p = node.props || {};
    const className = typeof p.className === "string" ? p.className : "";
    if (className) classNames.push(className);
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
  return { cards, classNames };
}

let failed = false;
const check = (cond, msg) => { if (!cond) { failed = true; console.error("RED \u2014 " + msg); } };

const E = "\u{1F680}";
const agents = [
  { slug: "alpha", name: "Alpha", emoji: E, description: "booking manager", usecase: "u" },
  { slug: "beta", name: "Beta", emoji: "\u{1F4BB}", description: "accounting", usecase: "u" },
  { slug: "gamma", name: "Gamma", emoji: "\u{1F916}", description: "sales lead gen", usecase: "u" },
  { slug: "delta", name: "Delta", emoji: "\u{1F680}", description: "data analyst", usecase: "u" },
];
const teams = [
  { id: "a", name: "Team A", agents: ["alpha"] },
  { id: "b", name: "Team B", agents: [] },
];

// ---- Scenario A: EMPTY query restores the unfiltered list ----
{
  const { cards, classNames } = await renderPanel(agents, teams, "");
  const cardA = cards.find((c) => c.name === "Team A");
  const cardB = cards.find((c) => c.name === "Team B");
  check(cards.length === 2, "empty-search: expected 2 team cards, got " + cards.length);
  if (cardA && cardB) {
    check(cardA.chips.some((ch) => ch.name === "Alpha" && ch.on), "empty-search: Alpha should be assigned chip in Team A");
    check(cardB.chips.every((ch) => ch.name !== "Alpha"), "empty-search: Alpha (assigned) must not appear in Team B");
    check(cardA.chips.some((ch) => ch.name === "Gamma" && !ch.on), "empty-search: Gamma should be candidate in Team A");
    check(cardB.chips.some((ch) => ch.name === "Gamma" && !ch.on), "empty-search: Gamma should be candidate in Team B");
  }
}

// ---- Scenario B: global search input renders ----
{
  const { classNames } = await renderPanel(agents, teams, "ga");
  check(classNames.some((c) => hasClass(c, "arp-set-search")), "search box (.arp-set-search) is missing");
}

// ---- Scenario C: query "ga" filters BOTH assigned and unassigned chips ----
{
  const { cards } = await renderPanel(agents, teams, "ga");
  const cardA = cards.find((c) => c.name === "Team A");
  const cardB = cards.find((c) => c.name === "Team B");
  if (cardA && cardB) {
    // gamma matches by name; it must be a candidate in BOTH cards.
    check(cardA.chips.some((ch) => ch.name === "Gamma" && !ch.on), "search 'ga': Gamma should be a candidate in Team A");
    check(cardB.chips.some((ch) => ch.name === "Gamma" && !ch.on), "search 'ga': Gamma should be a candidate in Team B");
    // alpha (assigned, does NOT match "ga") and beta/delta are filtered out.
    check(cardA.chips.every((ch) => ch.name !== "Alpha"), "search 'ga': non-matching assigned Alpha should be filtered from Team A");
    check(cardB.chips.every((ch) => ch.name !== "Alpha"), "search 'ga': non-matching Alpha must not appear in Team B");
    check(cardA.chips.every((ch) => ch.name !== "Beta" && ch.name !== "Delta"), "search 'ga': Beta/Delta filtered from Team A");
  }
}

// ---- Scenario D: query "alpha" keeps exclusivity under search ----
// alpha is ASSIGNED to Team A; even though the query matches alpha, it must only
// appear (as an assigned chip) in Team A and NEVER as a candidate in Team B.
{
  const { cards } = await renderPanel(agents, teams, "alpha");
  const cardA = cards.find((c) => c.name === "Team A");
  const cardB = cards.find((c) => c.name === "Team B");
  if (cardA && cardB) {
    check(cardA.chips.some((ch) => ch.name === "Alpha" && ch.on), "search 'alpha': Alpha should be assigned chip in Team A");
    check(cardB.chips.every((ch) => ch.name !== "Alpha"), "search 'alpha': EXCLUSIVITY — Alpha must not leak into Team B");
  }
}

if (failed) process.exit(1);
console.log("GREEN \u2014 global search filter: one box narrows assigned + unassigned chips per team; exclusivity preserved under search");
