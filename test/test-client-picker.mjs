// Red/green test for the client picker v0.4.2 behaviors:
//  (1) deselect — a "clear" control + a way to talk to the base agent
//  (2) tooltip labels — description/usecase prefixes
//  (3) tooltip anti-clip — tooltips render through react-dom createPortal
//      (escaping .arp-list overflow-y:auto) instead of an in-row .arp-tip.
// Renders the picker from the built bundle under a mocked loader ctx, seeds
// React.useState, and walks the element tree for the assertions.
import { pathToFileURL } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import path from "node:path";

const nodeRequire = createRequire(import.meta.url);
const pkg = path.dirname(new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const clientPath = path.join(pkg, "lib", "client.js");

// Seed React.useState so the picker renders deterministically.
// Hook order in RosterPicker: 0=roster 1=error 2=open 3=filter 4=tip
const SEED = [
  { selected: "alpha", agents: [
      { slug: "alpha", name: "Alpha", emoji: "\u{1F680}", description: "desc-alpha", usecase: "use-alpha", division: "team-A" },
      { slug: "beta", name: "Beta", emoji: "\u{1F4BB}", description: "desc-beta", usecase: "use-beta", division: "team-A" },
    ], commands: [ { id: "greet", description: "Say hi", argumentHint: "" } ], ready: true },
  null, // error
  true, // open
  "",   // filter
  { kind: "usecase", text: "use-alpha", x: 10, y: 20 }, // active tip
];

const stage = mkdtempSync(path.join(tmpdir(), "arp-picker-test-"));
mkdirSync(path.join(stage, "node_modules", "react"), { recursive: true });
mkdirSync(path.join(stage, "node_modules", "react-dom"), { recursive: true });
writeFileSync(path.join(stage, "node_modules", "react", "package.json"), JSON.stringify({ name: "react", main: "index.js" }));
writeFileSync(path.join(stage, "node_modules", "react-dom", "package.json"), JSON.stringify({ name: "react-dom", main: "index.js" }));
// fake react: controllable useState via SEED, no-op effects, createElement passthrough
writeFileSync(path.join(stage, "node_modules", "react", "index.js"),
  `const SEED = ${JSON.stringify(SEED)};\n` +
  `let idx = 0;\n` +
  `module.exports = {\n` +
  `  useState: (init) => { const s = idx < SEED.length ? SEED[idx++] : undefined; return [s !== undefined ? s : init, () => {}]; },\n` +
  `  useEffect: () => {}, useCallback: (fn) => fn,\n` +
  `  createElement: (type, props, ...children) => { const node = { type, props: props ?? {}, children }; return typeof type === "function" ? type(node.props) : node; },\n` +
  `};\n`);
// fake react-dom: createPortal wraps the element in a {__portal:true} marker
writeFileSync(path.join(stage, "node_modules", "react-dom", "index.js"),
  `module.exports = { createPortal: (el, target) => ({ __portal: true, el, target }) };\n`);

let def = null;
globalThis.document = { querySelector: () => null, createElement: () => ({ dataset: {}, textContent: "" }), head: { appendChild: () => {} }, body: {} };
globalThis.window = { __ModuleLoader__: { load: (d) => { def = d; } } };
await import(pathToFileURL(clientPath).href);

if (!def || def.id !== "dsh-custom-agents") throw new Error("bundle did not register: " + def && def.id);
const mod = def.factory((spec) => {
  if (spec === "react") return nodeRequire(path.join(stage, "node_modules", "react"));
  if (spec === "react-dom") return nodeRequire(path.join(stage, "node_modules", "react-dom"));
  throw new Error("unexpected require: " + spec);
});

// --- tree walker: collect text + className, detect portal nodes ---
const texts = [];
const classNames = [];
let sawPortal = false;
function walk(node) {
  if (!node) return;
  if (typeof node === "string" || typeof node === "number") { texts.push(String(node)); return; }
  if (Array.isArray(node)) { node.forEach(walk); return; }
  if (node.__portal) { sawPortal = true; walk(node.el); return; }
  if (node && node.props && typeof node.props.className === "string") classNames.push(node.props.className);
  const c = node.children;
  if (Array.isArray(c)) c.forEach(walk); else walk(c);
}

// --- mock ctx; capture the injected slot component ---
let injectedComp = null;
const remoteNs = { getState: async () => ({ ok: true, value: { mode: "group", selected: null, enabled: {}, agents: [], commands: [], ready: true } }) };
const ctx = {
  get: (k) => (k === "remote" ? { $mount: async () => () => {} } : { registerSource: () => () => {} }),
  reflect: { get: (k) => (k === "remote.agentRoster" ? remoteNs : undefined) },
  effect: (fn) => { const r = fn(); if (r && typeof r.then === "function") r.then(() => {}); return r; },
  slots: { inject: (_slot, f) => { const r = f(); injectedComp = r && r.comp; }, register: (_opts, comp) => ({ comp }) },
  sessions: { list: { getSnapshot: () => ({ current: "s1", byId: { s1: { cwd: "/w" } } }) } },
};

try {
  mod.apply(ctx);
} catch (err) {
  console.error("RED — apply() threw:", err.message);
  process.exit(1);
}
if (!injectedComp) {
  console.error("RED — no injected slot component captured");
  process.exit(1);
}
walk(injectedComp());

// --- assertions ---
const allText = texts.join(" ");
let failed = false;
const check = (cond, msg) => { if (!cond) { failed = true; console.error("RED — " + msg); } };

// v0.9.0: sticky selection and deselect button retired in favor of native agent presets
check(!classNames.includes("arp-clear"), "v0.9.0 retired sticky deselect control (.arp-clear)");
check(sawPortal, "tooltip is NOT rendered through react-dom createPortal (clipped by .arp-list overflow)");
check(allText.includes("usecase:"), "usecase tooltip is missing the 'usecase:' label");
check(typeof mod.tooltipLabel === "function", "tooltipLabel helper is not exported");
if (typeof mod.tooltipLabel === "function") {
  check(mod.tooltipLabel("description") === "description:", "tooltipLabel('description') is wrong: " + mod.tooltipLabel("description"));
  check(mod.tooltipLabel("usecase") === "usecase:", "tooltipLabel('usecase') is wrong: " + mod.tooltipLabel("usecase"));
}

import { readFileSync } from "node:fs";

// Verify built client bundle contains the bulk preset deletion & selection classes
const clientCode = readFileSync(clientPath, "utf8");
check(clientCode.includes("arp-preset-checkbox"), "client bundle missing arp-preset-checkbox class");
check(clientCode.includes("arp-preset-toolbar"), "client bundle missing arp-preset-toolbar class");
check(clientCode.includes("deletePresets"), "client bundle missing deletePresets RPC call");
check(clientCode.includes("Mark all"), "client bundle missing 'Mark all' control");
check(clientCode.includes("Delete Selected"), "client bundle missing 'Delete Selected' control");

// Verify built client bundle contains top progress loader bar components
check(clientCode.includes("arp-progress-box"), "client bundle missing arp-progress-box class");
check(clientCode.includes("arp-progress-bar"), "client bundle missing arp-progress-bar class");
check(clientCode.includes("arp-progress-spinner"), "client bundle missing arp-progress-spinner class");
check(clientCode.includes("arp-progress-stats"), "client bundle missing arp-progress-stats class");
check(clientCode.includes("arp-progress-detail"), "client bundle missing arp-progress-detail class");

if (failed) process.exit(1);
console.log("GREEN — picker has labeled tooltips, portal-rendered (non-clipped) tooltips, and clean preset-first UI");
