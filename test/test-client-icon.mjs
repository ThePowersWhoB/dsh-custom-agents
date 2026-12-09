// Red/green test for v0.8.0: the chat-window plugin button (conversation.input.left).
//
// EXPECTED BEHAVIOR (user-confirmed):
//  - NO agent selected  -> the button shows the '@' glyph.
//  - an agent SELECTED  -> the button shows that agent's EMOJI, tinted
//                          (arp-btn-selected), and hovering reveals the agent's
//                          NAME (button title).
import { pathToFileURL } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import path from "node:path";

const nodeRequire = createRequire(import.meta.url);
const pkg = path.dirname(new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const clientPath = path.join(pkg, "lib", "client.js");

let failed = false;
const check = (cond, msg) => { if (!cond) { failed = true; console.error("RED — " + msg); } };

// Render the picker under a given RosterSummary seed and return { glyph, title, classTokens }.
// Hook order in RosterPicker: 0=roster 1=error 2=open 3=filter 4=tip 5=expanded
async function renderButton(seed, tag) {
  const stage = mkdtempSync(path.join(tmpdir(), "arp-icon-" + tag + "-"));
  mkdirSync(path.join(stage, "node_modules", "react"), { recursive: true });
  mkdirSync(path.join(stage, "node_modules", "react-dom"), { recursive: true });
  writeFileSync(path.join(stage, "node_modules", "react", "package.json"), JSON.stringify({ name: "react", main: "index.js" }));
  writeFileSync(path.join(stage, "node_modules", "react-dom", "package.json"), JSON.stringify({ name: "react-dom", main: "index.js" }));
  writeFileSync(path.join(stage, "node_modules", "react", "index.js"),
    `const SEED = ${JSON.stringify(seed)};\n` +
    `let idx = 0;\n` +
    `module.exports = {\n` +
    `  useState: (init) => { const s = idx < SEED.length ? SEED[idx++] : undefined; return [s !== undefined ? s : init, () => {}]; },\n` +
    `  useEffect: () => {}, useCallback: (fn) => fn,\n` +
    `  createElement: (type, props, ...children) => { const node = { type, props: props ?? {}, children }; return typeof type === "function" ? type(node.props) : node; },\n` +
    `};\n`);
  writeFileSync(path.join(stage, "node_modules", "react-dom", "index.js"),
    `module.exports = { createPortal: (el, target) => ({ __portal: true, el, target }) };\n`);

  let def = null;
  globalThis.document = { querySelector: () => null, createElement: () => ({ dataset: {}, textContent: "" }), head: { appendChild: () => {} }, body: {} };
  globalThis.window = { __ModuleLoader__: { load: (d) => { def = d; } } };
  // cache-bust so each scenario re-registers the module (Node caches import()).
  await import(pathToFileURL(clientPath).href + "?t=" + tag);
  const mod = def.factory((spec) => {
    if (spec === "react") return nodeRequire(path.join(stage, "node_modules", "react"));
    if (spec === "react-dom") return nodeRequire(path.join(stage, "node_modules", "react-dom"));
    throw new Error("unexpected require: " + spec);
  });

  let pickerComp = null;
  const remoteNs = { getState: async () => ({ ok: true, value: { selected: null, agents: [], commands: [], ready: true } }) };
  const ctx = {
    get: (k) => (k === "remote" ? { $mount: async () => () => {} } : { registerSource: () => () => {} }),
    reflect: { get: (k) => (k === "remote.agentRoster" ? remoteNs : undefined) },
    effect: (fn) => { const r = fn(); if (r && typeof r.then === "function") r.then(() => {}); return r; },
    slots: { inject: (slot, f) => { const r = f(); if (slot === "conversation.input.left") pickerComp = r && r.comp; }, register: (_o, comp) => ({ comp }) },
    sessions: { list: { getSnapshot: () => ({ current: "s1", byId: { s1: { cwd: "/w" } } }) } },
  };
  mod.apply(ctx);
  if (!pickerComp) throw new Error("no conversation.input.left picker component captured (" + tag + ")");

  // walk to the .arp-btn element (match the class by TOKEN: "arp-btn arp-btn-selected")
  const tokensOf = (n) => (typeof n?.props?.className === "string" ? n.props.className.split(/\s+/) : []);
  let button = null;
  function walk(node) {
    if (!node || button) return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (typeof node !== "object") return;
    if (tokensOf(node).includes("arp-btn")) { button = node; return; }
    const c = node.children;
    if (Array.isArray(c)) c.forEach(walk); else walk(c);
  }
  walk(pickerComp());
  if (!button) throw new Error("the picker button (.arp-btn) is missing (" + tag + ")");
  const glyphs = Array.isArray(button.children) ? button.children : [button.children];
  return { glyph: String(glyphs.find((g) => typeof g === "string" && g.length > 0) ?? ""), title: String(button.props.title ?? ""), classTokens: tokensOf(button) };
}

// --- Scenario A: default state -> '@' button ---
const none = await renderButton([
  { selected: null, agents: [{ slug: "alpha", name: "Alpha", emoji: "\u{1F680}", description: "d", usecase: "u", division: "t" }], commands: [], ready: true },
  null, false, "", null, {},
], "none");
check(none.glyph === "@", "the button must show '@' (got: " + JSON.stringify(none.glyph) + ")");
check(!none.classTokens.includes("arp-btn-selected"), "the button must not carry arp-btn-selected tint in v0.9.0");
check(none.title.includes("Agent roster"), "the button title explains its role (got: " + JSON.stringify(none.title) + ")");

// --- Scenario B: in v0.9.0 presets are main models; button consistently serves as @-mention drawer ---
const sel = await renderButton([
  { selected: "alpha", agents: [{ slug: "alpha", name: "Alpha", emoji: "\u{1F680}", description: "d", usecase: "u", division: "t" }], commands: [], ready: true },
  null, false, "", null, {},
], "sel");
check(sel.glyph === "@", "in v0.9.0 the button consistently displays '@' (got: " + JSON.stringify(sel.glyph) + ")");
check(!sel.classTokens.includes("arp-btn-selected"), "in v0.9.0 the button never carries arp-btn-selected tint");
check(sel.title.includes("Agent roster"), "button title remains consistent in v0.9.0");

if (failed) process.exit(1);
console.log("GREEN — v0.9.0 button consistently shows '@' and acts as @-mention drawer without sticky selection tint");
