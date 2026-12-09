// Red/green test: client apply() must complete cleanly under a mocked loader ctx.
// Reproduces live-UI failure: "ensureRemote is not defined" (dangling call left in apply).
import { pathToFileURL } from "node:url";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import path from "node:path";

const nodeRequire = createRequire(import.meta.url);

const pkg = path.dirname(new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const clientPath = path.join(pkg, "lib", "client.js");

// Stage a fake node_modules so require("react") resolves inside the bundle factory.
const stage = mkdtempSync(path.join(tmpdir(), "arp-client-test-"));
mkdirSync(path.join(stage, "node_modules", "react"), { recursive: true });
writeFileSync(path.join(stage, "node_modules", "react", "package.json"), JSON.stringify({ name: "react", main: "index.js" }));
writeFileSync(path.join(stage, "node_modules", "react", "index.js"), "module.exports = { createElement: (...a) => ({ type: a[0], props: a[1], children: a[2] }) };");
// react-dom is a platform-frozen external (neverBundle) since v0.4.2; the bundle
// require()s it, so the harness must resolve it (createPortal passthrough).
mkdirSync(path.join(stage, "node_modules", "react-dom"), { recursive: true });
writeFileSync(path.join(stage, "node_modules", "react-dom", "package.json"), JSON.stringify({ name: "react-dom", main: "index.js" }));
writeFileSync(path.join(stage, "node_modules", "react-dom", "index.js"), "module.exports = { createPortal: (el) => el };");

let def = null;
globalThis.window = { __ModuleLoader__: { load: (d) => { def = d; } } };
await import(pathToFileURL(clientPath).href);

if (!def || def.id !== "dsh-custom-agents") throw new Error("bundle did not register");
const mod = def.factory((spec) => {
  if (spec === "react") return nodeRequire(path.join(stage, "node_modules", "react"));
  if (spec === "react-dom") return nodeRequire(path.join(stage, "node_modules", "react-dom"));
  throw new Error("unexpected require: " + spec);
});

// Mock ctx: effect invokes the factory, captures its disposer (async resolved later); reflect serves the namespace.
let mounted = 0;
const remoteNs = { getState: async () => ({ ok: true, value: { mode: "group", selected: null, enabled: {}, agents: [], commands: [], ready: true } }) };
const disposers = [];
const ctx = {
  get: (k) => (k === "remote" ? { $mount: async () => () => { mounted += 1; } } : { registerSource: () => () => {} }),
  reflect: { get: (k) => (k === "remote.agentRoster" ? remoteNs : undefined) },
  effect: (fn, label) => { const r = fn(); if (r && typeof r.then === "function") r.then((d) => { if (typeof d === "function") disposers.push(d); }); return r; },
  slots: { inject: (slot, f) => f(), register: (opts, comp) => ({ opts, comp }) }
};

try {
  mod.apply(ctx);
} catch (err) {
  console.error("RED — apply() threw:", err.message);
  process.exit(1);
}
// Drain async effects: mount must resolve, and its disposer must be a real function that unmounts.
await new Promise((r) => setImmediate(r));
if (disposers.length === 0) {
  console.error("RED — mount effect produced no disposer (mount failed or silently rejected)");
  process.exit(1);
}
disposers.forEach((d) => d());
if (mounted !== 1) {
  console.error("RED — disposer did not unmount (mounted calls: " + mounted + ")");
  process.exit(1);
}
console.log("GREEN — apply() completed; mount effect resolved and disposer unmounts cleanly");