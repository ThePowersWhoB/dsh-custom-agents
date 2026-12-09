window.__ModuleLoader__.load({
	id: "dsh-custom-agents",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		//#region \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		//#endregion
		let react = require("react");
		react = __toESM(react, 1);
		let react_dom = require("react-dom");
		//#region src/remote-contract.ts
		const PASSTHROUGH_SCHEMA = { parse: (value) => value };
		function strictCodec(typeSymbol) {
			return {
				mode: "strict",
				typeSymbol,
				create: () => PASSTHROUGH_SCHEMA,
				schema: PASSTHROUGH_SCHEMA
			};
		}
		function jsonParameter(name) {
			return {
				name,
				wire: name,
				source: "json",
				codec: strictCodec(name)
			};
		}
		function descriptor(method, parameters) {
			return {
				id: `dsh-custom-agents#agentRoster/${method}`,
				service: "agentRoster",
				namespace: "agentRoster",
				method,
				invocation: { kind: "direct" },
				parameters,
				result: strictCodec("AgentRosterState")
			};
		}
		/** Client-side Typert Remote contribution (mounted with ctx.remote.$mount). */
		const TYPERT_REMOTE = {
			package: "dsh-custom-agents",
			descriptors: [
				descriptor("getState", [jsonParameter("cwd")]),
				descriptor("select", [jsonParameter("slug")]),
				descriptor("refresh", [jsonParameter("cwd")]),
				descriptor("getCommandBody", [jsonParameter("id")]),
				descriptor("getTeams", []),
				descriptor("setTeams", [jsonParameter("teams")]),
				descriptor("getTeamsExport", []),
				descriptor("setTeamsImport", [jsonParameter("teams")]),
				descriptor("syncPresets", [jsonParameter("options")]),
				descriptor("listPresets", []),
				descriptor("deletePreset", [jsonParameter("slug")]),
				descriptor("deletePresets", [jsonParameter("slugs")])
			]
		};
		//#endregion
		//#region src/client/index.ts
		const inject = [
			"remote",
			"slots",
			"inputTriggers",
			"sessions"
		];
		/** Tooltip label prefix: ℹ️ -> "description:", 🎯 -> "usecase:". */
		function tooltipLabel(kind) {
			return kind === "description" ? "description:" : "usecase:";
		}
		const createElement = react.default.createElement;
		const css = [
			".arp-root{position:relative;display:inline-flex;align-items:center;margin-right:6px;z-index:41}",
			".arp-btn{align-items:center;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;cursor:pointer;display:inline-flex;font-size:15px;height:28px;justify-content:center;padding:0;width:28px;color:var(--dsw-alias-label-primary)}",
			".arp-btn:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}",
			".arp-btn-selected{background:var(--dsw-alias-active-bg,var(--dsw-alias-interactive-bg-active));border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:700}",
			".arp-backdrop{bottom:0;left:0;position:fixed;right:0;top:0;z-index:60}",
			".arp-panel{background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:12px;bottom:calc(100% + 8px);box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column;left:0;max-height:min(440px,calc(100vh - 120px));position:absolute;width:360px;z-index:61}",
			".arp-panel-down{bottom:auto;top:calc(100% + 8px)}",
			".arp-head{align-items:center;border-bottom:1px solid var(--dsw-alias-border-l1);display:flex;gap:6px;padding:8px}",
			".arp-count{color:var(--dsw-alias-label-caption);font-size:11px;margin-left:auto;white-space:nowrap}",
			".arp-refresh{background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;flex:none;font-size:12px;padding:2px 6px}",
			".arp-refresh:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".arp-clear{align-items:center;background:transparent;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-secondary));cursor:pointer;display:inline-flex;flex:none;font-size:12px;height:22px;justify-content:center;padding:0 8px}",
			".arp-clear:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".arp-filter{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-primary);font-size:12px;margin:6px 8px 0;padding:5px 8px}",
			".arp-tabs{display:flex;gap:4px;padding:6px 8px 2px;background:transparent}",
			".arp-tab{flex:1;background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:4px 6px;font-size:11px;font-weight:500;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:all .15s ease;text-align:center}",
			".arp-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".arp-tab-active{background:var(--dsw-alias-bg-overlay);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}",
			".arp-list{overflow-y:auto;padding:6px 4px 8px}",
			".arp-row{align-items:center;border-radius:6px;display:flex;gap:6px;padding:4px 6px;position:relative}",
			".arp-row:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".arp-row-selected{outline:1px solid var(--dsw-alias-brand-primary)}",
			".arp-emoji{flex:none;font-size:14px;text-align:center;width:18px}",
			".arp-name{color:var(--dsw-alias-label-primary);cursor:pointer;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".arp-desc{color:var(--dsw-alias-label-tertiary);flex:1;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
			".arp-section{color:var(--dsw-alias-label-caption);font-size:11px;letter-spacing:.04em;margin:8px 6px 2px;text-transform:uppercase}",
			".arp-div-header{align-items:center;color:var(--dsw-alias-label-secondary);cursor:pointer;display:flex;font-size:11px;font-weight:600;gap:5px;letter-spacing:.04em;margin:8px 6px 2px;text-transform:uppercase}",
			".arp-div-header:hover{color:var(--dsw-alias-label-primary)}",
			".arp-div-arrow{flex:none;font-size:9px;width:10px}",
			".arp-div-count{color:var(--dsw-alias-label-caption);font-weight:400;margin-left:auto;text-transform:none}",
			".arp-empty{color:var(--dsw-alias-label-tertiary);font-size:12px;padding:12px;text-align:center}",
			".arp-error{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-primary));font-size:11px;padding:4px 10px;text-align:left;white-space:normal}",
			".arp-info{color:var(--dsw-alias-label-tertiary);cursor:help;flex:none;font-size:12px;position:relative}",
			".arp-tip-float{background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.22);color:var(--dsw-alias-label-primary);font-size:12px;max-width:320px;padding:6px 9px;pointer-events:none;position:fixed;white-space:normal;width:280px;z-index:9999}",
			".arp-tip-label{color:var(--dsw-alias-label-tertiary);font-weight:600;margin-right:4px}",
			".arp-set{box-sizing:border-box;display:flex;flex-direction:column;gap:12px;max-width:760px;margin:0 auto;padding:8px 16px 24px;min-width:0;width:100%}",
			".arp-set-head{align-items:center;display:flex;gap:8px}",
			".arp-set-title{color:var(--dsw-alias-label-primary);font-size:15px;font-weight:600;margin:0}",
			".arp-set-actions{margin-left:auto;display:flex;gap:6px}",
			".arp-set-btn{background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:12px;padding:4px 10px}",
			".arp-set-btn:hover{background:var(--dsw-alias-interactive-bg-hover)}",
			".arp-set-btn-primary{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary-inverted)}",
			".arp-set-btn-primary:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 82%,#000);border-color:var(--dsw-alias-brand-primary)}",
			".arp-set-btn-danger{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-secondary))}",
			".arp-set-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;display:flex;flex-direction:column;gap:8px;padding:12px}",
			".arp-set-card-head{align-items:center;display:flex;gap:8px}",
			".arp-set-collapse{align-items:center;background:transparent;border:0;color:var(--dsw-alias-label-secondary);cursor:pointer;display:inline-flex;flex:none;font-size:12px;padding:2px}",
			".arp-set-collapse:hover{color:var(--dsw-alias-label-primary)}",
			".arp-set-card .arp-set-agents{transition:opacity .15s}",
			".arp-set-card-collapsed .arp-set-agents{display:none}",
			".arp-set-name{background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-primary);flex:1;font-size:13px;padding:4px 8px}",
			".arp-set-desc{color:var(--dsw-alias-label-tertiary);font-size:11px}",
			".arp-set-agents{display:flex;flex-wrap:wrap;gap:6px}",
			".arp-set-agent{align-items:center;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;color:var(--dsw-alias-label-secondary);cursor:pointer;display:inline-flex;font-size:11px;gap:4px;padding:2px 8px}",
			".arp-set-agent-on{background:var(--dsw-alias-interactive-bg-active);border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}",
			".arp-set-note{color:var(--dsw-alias-label-caption);font-size:11px}",
			".arp-set-search{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;color:var(--dsw-alias-label-primary);font-size:12px;padding:6px 9px;width:100%;box-sizing:border-box}",
			".arp-set-search-block{margin-bottom:8px}",
			".arp-set-search-label{display:block;color:var(--dsw-alias-label-secondary);font-size:11px;font-weight:600;margin-bottom:3px}",
			".arp-set-msg{color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-secondary));font-size:11px}",
			".arp-set-err{color:var(--dsw-alias-state-error-primary,var(--dsw-alias-label-primary));font-size:11px;white-space:normal}",
			".arp-set-empty{color:var(--dsw-alias-label-tertiary);font-size:12px;padding:16px;text-align:center}",
			".arp-set-tabs{display:flex;gap:8px;margin-bottom:12px;border-bottom:1px solid var(--dsw-alias-border-l1);padding-bottom:8px}",
			".arp-set-tab{background:transparent;border:none;border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:12px;font-weight:500;padding:6px 12px}",
			".arp-set-tab:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}",
			".arp-set-tab-active{background:var(--dsw-alias-interactive-bg-active);color:var(--dsw-alias-label-primary);font-weight:600}",
			".arp-preset-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:10px 12px;margin-bottom:8px;display:flex;flex-direction:column;gap:6px}",
			".arp-preset-head{display:flex;align-items:center;justify-content:space-between;gap:8px}",
			".arp-preset-title{font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary);display:flex;align-items:center;gap:6px}",
			".arp-preset-slug{font-family:monospace;font-size:11px;color:var(--dsw-alias-label-tertiary)}",
			".arp-preset-desc{font-size:12px;color:var(--dsw-alias-label-secondary);line-height:1.4}",
			".arp-preset-actions{display:flex;align-items:center;gap:8px}",
			".arp-preset-badges{display:flex;gap:4px;align-items:center}",
			".arp-preset-badge{font-size:10px;padding:1px 6px;border-radius:4px;border:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary);text-transform:capitalize}",
			".arp-preset-badge-ws{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}",
			".arp-preset-badge-global{border-color:var(--dsw-alias-state-success-primary,#10b981);color:var(--dsw-alias-state-success-primary,#10b981)}",
			".arp-preset-card-selected{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1px var(--dsw-alias-brand-primary)}",
			".arp-preset-toolbar{display:flex;align-items:center;justify-content:space-between;padding:8px 0;margin-bottom:8px;border-bottom:1px solid var(--dsw-alias-border-l1);flex-wrap:wrap;gap:8px}",
			".arp-preset-toolbar-left{display:flex;align-items:center;gap:12px}",
			".arp-preset-select-all{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-primary);cursor:pointer;user-select:none}",
			".arp-preset-checkbox{cursor:pointer;width:15px;height:15px;accent-color:var(--dsw-alias-brand-primary);margin:0}",
			".arp-preset-count-badge{font-size:11px;color:var(--dsw-alias-label-secondary);padding:2px 6px;border-radius:4px;background:var(--dsw-alias-bg-layer-2)}",
			".arp-progress-box{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-left:4px solid var(--dsw-alias-brand-primary);border-radius:8px;padding:10px 14px;margin-bottom:12px;display:flex;flex-direction:column;gap:8px;box-shadow:0 2px 8px rgba(0,0,0,.06)}",
			".arp-progress-info{display:flex;align-items:center;justify-content:space-between;gap:8px}",
			".arp-progress-title{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}",
			".arp-progress-spinner{width:13px;height:13px;border:2px solid var(--dsw-alias-border-l2);border-top-color:var(--dsw-alias-brand-primary);border-radius:50%;animation:arp-spin .7s linear infinite;display:inline-block;flex:none}",
			"@keyframes arp-spin{to{transform:rotate(360deg)}}",
			".arp-progress-stats{font-size:12px;font-weight:600;color:var(--dsw-alias-brand-primary);display:flex;align-items:center;gap:4px}",
			".arp-progress-track{background:var(--dsw-alias-bg-layer-2);border-radius:999px;height:6px;overflow:hidden;width:100%;position:relative}",
			".arp-progress-bar{background:var(--dsw-alias-brand-primary);height:100%;border-radius:999px;transition:width .2s ease-out}",
			".arp-progress-detail{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--dsw-alias-label-secondary);gap:8px}",
			".arp-progress-item{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:70%}",
			".arp-progress-remaining{color:var(--dsw-alias-label-caption);font-weight:500;white-space:nowrap}"
		].join("\n");
		const tagId = "dsh-custom-agents/client.css";
		if (typeof document !== "undefined" && document.querySelector(`style[data-plugin-css="${tagId}"]`) === null) {
			const styleTag = document.createElement("style");
			styleTag.dataset.plugin = "dsh-custom-agents";
			styleTag.dataset.pluginCss = tagId;
			styleTag.textContent = css;
			document.head.appendChild(styleTag);
		}
		function apply(ctx) {
			const remote = ctx.get("remote");
			let remoteNs = null;
			let resolveMount = null;
			let rejectMount = null;
			const mountReady = new Promise((resolve, reject) => {
				resolveMount = resolve;
				rejectMount = reject;
			});
			let mountError = null;
			let cachedRoster = {
				selected: null,
				agents: [],
				commands: [],
				ready: false
			};
			ctx.effect(async () => {
				let dispose;
				try {
					dispose = await remote.$mount(TYPERT_REMOTE);
				} catch (err) {
					mountError = err instanceof Error ? err.message : String(err);
					rejectMount(err);
					throw err;
				}
				remoteNs = ctx.reflect.get("remote.agentRoster");
				if (!remoteNs) {
					const missing = /* @__PURE__ */ new Error("the agentRoster Remote namespace did not mount");
					mountError = missing.message;
					rejectMount(missing);
					throw missing;
				}
				resolveMount();
				call("getState", sessionCwd()).then((v) => {
					if (v && Array.isArray(v.agents)) cachedRoster = v;
				}).catch(() => {});
				return () => {
					remoteNs = void 0;
					dispose();
				};
			}, "dsh-custom-agents: mount remote");
			function call(method, ...args) {
				return mountReady.then(() => {
					if (!remoteNs || typeof remoteNs[method] !== "function") throw new Error(`agentRoster/${method} is not mounted`);
					return remoteNs[method](...args);
				}).then((res) => {
					if (!res || res.ok !== true) throw new Error(res && res.error ? `${res.error.code}: ${res.error.message}` : `agentRoster/${method} failed`);
					return res.value;
				});
			}
			function sessionCwd() {
				try {
					const snapshot = ctx.sessions && ctx.sessions.list ? ctx.sessions.list.getSnapshot() : void 0;
					const current = snapshot && snapshot.current;
					if (current && snapshot.byId && snapshot.byId[current]) return snapshot.byId[current].cwd;
					return;
				} catch {
					return;
				}
			}
			function insertTextIntoInput(textToInsert) {
				if (typeof document === "undefined") return;
				const el = document.querySelector("textarea, .dsw-input-box textarea, [contenteditable=\"true\"]");
				if (!el) return;
				if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
					const start = el.selectionStart ?? el.value.length;
					const end = el.selectionEnd ?? el.value.length;
					const before = el.value.slice(0, start);
					const after = el.value.slice(end);
					el.value = before + textToInsert + after;
					el.selectionStart = el.selectionEnd = start + textToInsert.length;
					el.dispatchEvent(new Event("input", { bubbles: true }));
					el.focus();
				} else if (el.isContentEditable) {
					el.focus();
					document.execCommand("insertText", false, textToInsert);
				}
			}
			function RosterPicker() {
				const stateSt = react.default.useState(cachedRoster.ready ? cachedRoster : {
					selected: null,
					agents: [],
					commands: [],
					ready: false
				});
				const state = stateSt[0];
				const setState = stateSt[1];
				const errSt = react.default.useState(null);
				const loadErr = errSt[0] || mountError;
				const setError = errSt[1];
				const openSt = react.default.useState(false);
				const open = openSt[0];
				const setOpen = openSt[1];
				const filterSt = react.default.useState("");
				const filter = filterSt[0];
				const setFilter = filterSt[1];
				const tipSt = react.default.useState(null);
				const tip = tipSt[0];
				const setTip = tipSt[1];
				const hideTip = () => setTip(null);
				const expandedSt = react.default.useState({});
				const expanded = expandedSt[0];
				const setExpanded = expandedSt[1];
				const toggleDiv = (div) => setExpanded((prev) => ({
					...prev,
					[div]: !prev[div]
				}));
				const btnRef = typeof react.default.useRef === "function" ? react.default.useRef(null) : { current: null };
				const placementSt = react.default.useState({});
				const placement = placementSt[0];
				const setPlacement = placementSt[1];
				const tabSt = react.default.useState("agents");
				const tab = tabSt[0];
				const setTab = tabSt[1];
				function showTip(kind, text, e) {
					const rect = e.currentTarget.getBoundingClientRect();
					setTip({
						kind,
						text,
						x: rect.left,
						y: rect.bottom + 6
					});
				}
				const updatePlacement = react.default.useCallback(() => {
					if (!btnRef.current || typeof window === "undefined") return;
					const rect = btnRef.current.getBoundingClientRect();
					const spaceAbove = rect.top - 16;
					const spaceBelow = window.innerHeight - rect.bottom - 16;
					const openDownwards = spaceAbove < 280 && spaceBelow > spaceAbove;
					setPlacement({
						maxHeight: Math.max(200, Math.min(440, openDownwards ? spaceBelow : spaceAbove)),
						openDownwards
					});
				}, []);
				react.default.useEffect(() => {
					if (!open) return;
					updatePlacement();
					window.addEventListener("resize", updatePlacement);
					window.addEventListener("scroll", updatePlacement, true);
					return () => {
						window.removeEventListener("resize", updatePlacement);
						window.removeEventListener("scroll", updatePlacement, true);
					};
				}, [open, updatePlacement]);
				const refresh = react.default.useCallback(() => {
					call("getState", sessionCwd()).then((v) => {
						setError(null);
						if (v) {
							cachedRoster = v;
							setState(v);
						}
					}, (e) => {
						setError(e instanceof Error ? e.message : String(e));
					});
				}, []);
				react.default.useEffect(() => {
					refresh();
					const timer = setInterval(() => {
						if (open) refresh();
					}, 15e3);
					return () => {
						clearInterval(timer);
					};
				}, [open, refresh]);
				react.default.useEffect(() => {
					if (open) refresh();
				}, [open, refresh]);
				const q = filter.toLowerCase();
				const filteredAgents = state.agents.filter((a) => !q || a.slug.toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || (a.division ?? "").toLowerCase().includes(q));
				const filteredCommands = state.commands.filter((c) => !q || c.id.toLowerCase().includes(q) || c.description && c.description.toLowerCase().includes(q));
				const divOrder = [];
				const divMap = /* @__PURE__ */ new Map();
				for (const a of filteredAgents) {
					const div = a.division?.trim() || "Other";
					if (!divMap.has(div)) {
						divMap.set(div, []);
						divOrder.push(div);
					}
					divMap.get(div).push(a);
				}
				const agentRows = [];
				for (const div of divOrder) {
					const members = divMap.get(div);
					const isOpen = !!expanded[div];
					agentRows.push(createElement("div", {
						key: "div-" + div,
						className: "arp-div-header",
						onClick: () => toggleDiv(div),
						title: isOpen ? "Collapse team" : "Expand team"
					}, createElement("span", { className: "arp-div-arrow" }, isOpen ? "▾" : "▸"), createElement("span", {}, div), createElement("span", { className: "arp-div-count" }, members.length + (members.length === 1 ? " agent" : " agents"))));
					if (!isOpen) continue;
					for (const a of members) agentRows.push(createElement("div", {
						key: a.slug,
						className: "arp-row"
					}, createElement("span", { className: "arp-emoji" }, a.emoji || "🤖"), createElement("span", {
						className: "arp-name",
						onClick: () => {
							insertTextIntoInput(`@${a.slug} `);
							setOpen(false);
						},
						title: `Click to insert @${a.slug} into chat`
					}, a.name), a.description ? createElement("span", {
						className: "arp-info",
						tabIndex: 0,
						onMouseEnter: (e) => showTip("description", a.description, e),
						onFocus: (e) => showTip("description", a.description, e),
						onMouseLeave: hideTip,
						onBlur: hideTip
					}, "ℹ️") : null, a.usecase ? createElement("span", {
						className: "arp-info",
						tabIndex: 0,
						onMouseEnter: (e) => showTip("usecase", a.usecase, e),
						onFocus: (e) => showTip("usecase", a.usecase, e),
						onMouseLeave: hideTip,
						onBlur: hideTip
					}, "🎯") : null));
				}
				const commandRows = filteredCommands.slice(0, 200).map((c) => createElement("div", {
					key: c.id,
					className: "arp-row"
				}, createElement("span", { className: "arp-emoji" }, "⌨️"), createElement("span", {
					className: "arp-name",
					onClick: () => {
						insertTextIntoInput(`/${c.id} `);
						setOpen(false);
					},
					title: `Click to insert /${c.id} into chat`
				}, "/" + c.id), createElement("span", { className: "arp-desc" }, c.description || c.argumentHint || "")));
				const errorBanner = loadErr ? createElement("div", { className: "arp-error" }, "Roster unavailable: " + loadErr + " (will keep retrying)") : null;
				const tooltip = tip && typeof document !== "undefined" ? (0, react_dom.createPortal)(createElement("div", {
					className: "arp-tip-float",
					style: {
						left: tip.x,
						top: tip.y
					}
				}, createElement("span", { className: "arp-tip-label" }, tooltipLabel(tip.kind) + " "), tip.text), document.body) : null;
				return createElement("div", { className: "arp-root" }, createElement("button", {
					ref: btnRef,
					className: "arp-btn",
					title: "Agent roster (click to insert @expert into chat)",
					onClick: (e) => {
						e.stopPropagation();
						setOpen((o) => !o);
					}
				}, "@"), open ? createElement("div", {
					className: "arp-backdrop",
					onClick: () => {
						setOpen(false);
					}
				}) : null, open ? createElement("div", {
					className: "arp-panel" + (placement.openDownwards ? " arp-panel-down" : ""),
					style: placement.maxHeight ? {
						maxHeight: placement.maxHeight + "px",
						...placement.openDownwards ? {
							bottom: "auto",
							top: "calc(100% + 8px)"
						} : {}
					} : void 0,
					onClick: (e) => {
						e.stopPropagation();
					}
				}, createElement("div", { className: "arp-head" }, createElement("button", {
					className: "arp-refresh",
					title: "Reload roster from disk",
					onClick: (e) => {
						e.stopPropagation();
						call("refresh", sessionCwd()).then(refresh, refresh);
					}
				}, "↻"), createElement("span", { className: "arp-count" }, `${state.agents.length} agents \u00B7 ${state.commands.length} commands`)), createElement("div", { className: "arp-tabs" }, createElement("button", {
					className: "arp-tab" + (tab === "agents" ? " arp-tab-active" : ""),
					onClick: () => setTab("agents")
				}, `Agents (${filteredAgents.length})`), createElement("button", {
					className: "arp-tab" + (tab === "commands" ? " arp-tab-active" : ""),
					onClick: () => setTab("commands")
				}, `Commands (${filteredCommands.length})`)), createElement("input", {
					className: "arp-filter",
					placeholder: tab === "agents" ? "Filter agents…" : "Filter slash commands…",
					value: filter,
					onChange: (e) => {
						const v = e.target.value;
						setFilter(v);
						if (v.startsWith("/") && tab !== "commands") setTab("commands");
					}
				}), createElement("div", { className: "arp-list" }, errorBanner, tab === "agents" ? state.agents.length === 0 ? createElement("div", { className: "arp-empty" }, loadErr ? null : state.ready ? "Roster is empty" : "Loading roster…") : agentRows : filteredCommands.length === 0 ? createElement("div", { className: "arp-empty" }, "No commands match filter") : commandRows)) : null, tooltip);
			}
			function TeamsPanel(props) {
				const agentsSt = react.default.useState([]);
				const teamsSt = react.default.useState([]);
				const errSt = react.default.useState(null);
				const msgSt = react.default.useState(null);
				const agents = agentsSt[0];
				const setAgents = agentsSt[1];
				const teams = teamsSt[0];
				const setTeams = teamsSt[1];
				const err = errSt[0];
				const setErr = errSt[1];
				const msg = msgSt[0];
				const setMsg = msgSt[1];
				const collapsedSt = react.default.useState({});
				const collapsed = collapsedSt[0];
				const setCollapsed = collapsedSt[1];
				const searchSt = react.default.useState("");
				const search = searchSt[0];
				const setSearch = searchSt[1];
				const teamSearchSt = react.default.useState("");
				const teamSearch = teamSearchSt[0];
				const setTeamSearch = teamSearchSt[1];
				const overwriteSt = react.default.useState(false);
				const overwrite = overwriteSt[0];
				const setOverwrite = overwriteSt[1];
				const syncingSt = react.default.useState(false);
				const syncing = syncingSt[0];
				const setSyncing = syncingSt[1];
				const tabSt = react.default.useState("teams");
				const tab = tabSt[0];
				const setTab = tabSt[1];
				const presetsSt = react.default.useState([]);
				const presets = presetsSt[0];
				const setPresets = presetsSt[1];
				const presetsLoadingSt = react.default.useState(false);
				const presetsLoading = presetsLoadingSt[0];
				const setPresetsLoading = presetsLoadingSt[1];
				const presetSearchSt = react.default.useState("");
				const presetSearch = presetSearchSt[0];
				const setPresetSearch = presetSearchSt[1];
				const deletingSlugSt = react.default.useState(null);
				const deletingSlug = deletingSlugSt[0];
				const setDeletingSlug = deletingSlugSt[1];
				const selectedPresetSlugsSt = react.default.useState([]);
				const selectedPresetSlugs = selectedPresetSlugsSt[0];
				const setSelectedPresetSlugs = selectedPresetSlugsSt[1];
				const bulkDeletingSt = react.default.useState(false);
				const bulkDeleting = bulkDeletingSt[0];
				const setBulkDeleting = bulkDeletingSt[1];
				const progressSt = react.default.useState({
					active: false,
					mode: "idle",
					title: "",
					current: 0,
					total: 0,
					currentItem: "",
					remaining: 0
				});
				const progress = progressSt[0];
				const setProgress = progressSt[1];
				const loadPresets = react.default.useCallback(() => {
					setPresetsLoading(true);
					call("listPresets").then((list) => {
						setPresets(Array.isArray(list) ? list : []);
						setPresetsLoading(false);
					}, (e) => {
						setPresetsLoading(false);
						setErr(e instanceof Error ? e.message : String(e));
					});
				}, []);
				const fileRef = react.default.useRef(null);
				const load = react.default.useCallback(() => {
					Promise.all([call("getState", sessionCwd()), call("getTeams")]).then((pair) => {
						setAgents(pair[0] && pair[0].agents || []);
						const loaded = (pair[1] || []).map((t) => ({
							id: t.id,
							name: t.name,
							agents: (t.agents || []).slice()
						}));
						setTeams(loaded);
						setErr(null);
					}, (e) => setErr(e instanceof Error ? e.message : String(e)));
					loadPresets();
				}, [loadPresets]);
				react.default.useEffect(() => {
					load();
				}, [load]);
				const addTeam = () => setTeams([...teams, {
					id: "team-" + Date.now(),
					name: "New Team",
					agents: []
				}]);
				const renameTeam = (id, name) => setTeams(teams.map((t) => t.id === id ? {
					...t,
					name
				} : t));
				const removeTeam = (id) => setTeams(teams.filter((t) => t.id !== id));
				const toggleAgent = (teamId, slug) => setTeams(teams.map((t) => t.id === teamId ? {
					...t,
					agents: t.agents.includes(slug) ? t.agents.filter((s) => s !== slug) : [...t.agents, slug]
				} : t));
				const save = () => {
					const clean = teams.filter((t) => t.id && t.name && t.name.trim());
					setMsg("Saving " + clean.length + " team(s)…");
					const onSave = (v) => {
						setMsg("Saved " + clean.length + " team(s)");
						const saved = (v && v.teams || clean).map((t) => ({
							id: t.id,
							name: t.name,
							agents: (t.agents || []).slice()
						}));
						setTeams(saved);
						setErr(null);
					};
					call("setTeams", clean).then(onSave, (e) => {
						setMsg(null);
						setErr(e instanceof Error ? e.message : String(e));
					});
				};
				const convertPresets = async () => {
					if (progress.active || syncing) return;
					setSyncing(true);
					setErr(null);
					setMsg(null);
					try {
						let targetAgents = agents;
						if (!targetAgents || targetAgents.length === 0) {
							const st = await call("getState", sessionCwd()).catch(() => null);
							if (st && Array.isArray(st.agents)) targetAgents = st.agents;
						}
						const total = targetAgents ? targetAgents.length : 0;
						if (total === 0) {
							setProgress({
								active: true,
								mode: "convert",
								title: "Converting presets…",
								current: 0,
								total: 1,
								currentItem: "All agents",
								remaining: 1
							});
							const res = await call("syncPresets", { overwrite });
							setProgress({
								active: true,
								mode: "convert",
								title: "Conversion complete",
								current: 1,
								total: 1,
								currentItem: "Done",
								remaining: 0
							});
							setMsg(res && res.message || "Converted presets successfully");
							loadPresets();
							setTimeout(() => setProgress((p) => ({
								...p,
								active: false
							})), 2e3);
							setSyncing(false);
							return;
						}
						const BATCH_SIZE = 25;
						let processed = 0;
						setProgress({
							active: true,
							mode: "convert",
							title: "Converting agents to presets…",
							current: 0,
							total,
							currentItem: targetAgents[0]?.name || targetAgents[0]?.slug || "",
							remaining: total
						});
						for (let i = 0; i < targetAgents.length; i += BATCH_SIZE) {
							const chunk = targetAgents.slice(i, i + BATCH_SIZE);
							const chunkSlugs = chunk.map((a) => a.slug);
							const lastItem = chunk[chunk.length - 1];
							await call("syncPresets", {
								overwrite,
								slugs: chunkSlugs
							});
							processed += chunk.length;
							const remaining = Math.max(0, total - processed);
							setProgress({
								active: true,
								mode: "convert",
								title: "Converting agents to presets…",
								current: processed,
								total,
								currentItem: lastItem?.name || lastItem?.slug || "",
								remaining
							});
						}
						setProgress({
							active: true,
							mode: "convert",
							title: "Presets converted successfully!",
							current: total,
							total,
							currentItem: "Completed all presets",
							remaining: 0
						});
						setMsg("Converted " + total + " presets successfully.");
						loadPresets();
						setTimeout(() => setProgress((p) => ({
							...p,
							active: false
						})), 2200);
					} catch (e) {
						setErr(e instanceof Error ? e.message : String(e));
						setProgress((p) => ({
							...p,
							active: false
						}));
					} finally {
						setSyncing(false);
					}
				};
				const deletePresetItem = (slug) => {
					if (progress.active || deletingSlug) return;
					setDeletingSlug(slug);
					setErr(null);
					setMsg(null);
					setProgress({
						active: true,
						mode: "delete",
						title: "Deleting preset \"" + slug + "\"…",
						current: 0,
						total: 1,
						currentItem: slug,
						remaining: 1
					});
					setPresets((prev) => prev.filter((p) => p.slug !== slug));
					setSelectedPresetSlugs((prev) => prev.filter((s) => s !== slug));
					call("deletePreset", slug).then((res) => {
						setDeletingSlug(null);
						setProgress({
							active: true,
							mode: "delete",
							title: "Deleted preset \"" + slug + "\"",
							current: 1,
							total: 1,
							currentItem: slug,
							remaining: 0
						});
						setMsg(res && res.message || "Deleted preset \"" + slug + "\"");
						setTimeout(() => setProgress((p) => ({
							...p,
							active: false
						})), 1500);
					}, (e) => {
						setDeletingSlug(null);
						setErr(e instanceof Error ? e.message : String(e));
						setProgress((p) => ({
							...p,
							active: false
						}));
						loadPresets();
					});
				};
				const deleteSelectedPresets = async () => {
					if (progress.active || bulkDeleting) return;
					const targets = selectedPresetSlugs.slice();
					if (targets.length === 0) return;
					setBulkDeleting(true);
					setErr(null);
					setMsg(null);
					const total = targets.length;
					const BATCH_SIZE = 20;
					let processed = 0;
					setProgress({
						active: true,
						mode: "delete",
						title: "Deleting selected presets…",
						current: 0,
						total,
						currentItem: targets[0] || "",
						remaining: total
					});
					try {
						for (let i = 0; i < targets.length; i += BATCH_SIZE) {
							const chunk = targets.slice(i, i + BATCH_SIZE);
							setPresets((prev) => prev.filter((p) => !chunk.includes(p.slug)));
							setSelectedPresetSlugs((prev) => prev.filter((s) => !chunk.includes(s)));
							await call("deletePresets", chunk);
							processed += chunk.length;
							const remaining = Math.max(0, total - processed);
							setProgress({
								active: true,
								mode: "delete",
								title: "Deleting selected presets…",
								current: processed,
								total,
								currentItem: chunk[chunk.length - 1] || "",
								remaining
							});
						}
						setProgress({
							active: true,
							mode: "delete",
							title: "Presets deleted successfully!",
							current: total,
							total,
							currentItem: "Completed",
							remaining: 0
						});
						setMsg("Deleted " + total + " preset(s) successfully.");
						loadPresets();
						setTimeout(() => setProgress((p) => ({
							...p,
							active: false
						})), 2e3);
					} catch (e) {
						setErr(e instanceof Error ? e.message : String(e));
						loadPresets();
						setProgress((p) => ({
							...p,
							active: false
						}));
					} finally {
						setBulkDeleting(false);
					}
				};
				const exportTeams = () => {
					call("getTeamsExport").then((arr) => {
						const teamsToExport = Array.isArray(arr) && arr.length > 0 ? arr : teams.length > 0 ? teams : [];
						const payload = JSON.stringify(teamsToExport, null, 2);
						const blob = new Blob([payload], { type: "application/json" });
						const url = URL.createObjectURL(blob);
						const a = document.createElement("a");
						a.href = url;
						a.download = "dsh-custom-agents-teams.json";
						document.body.appendChild(a);
						a.click();
						document.body.removeChild(a);
						URL.revokeObjectURL(url);
						setMsg("Exported " + teamsToExport.length + " team(s)");
						setErr(null);
					}, (e) => {
						if (teams.length > 0) {
							const payload = JSON.stringify(teams, null, 2);
							const blob = new Blob([payload], { type: "application/json" });
							const url = URL.createObjectURL(blob);
							const a = document.createElement("a");
							a.href = url;
							a.download = "dsh-custom-agents-teams.json";
							document.body.appendChild(a);
							a.click();
							document.body.removeChild(a);
							URL.revokeObjectURL(url);
							setMsg("Exported " + teams.length + " team(s) from current view");
							setErr(null);
						} else setErr(e instanceof Error ? e.message : String(e));
					});
				};
				const importTeams = (ev) => {
					const inputEl = ev && ev.target;
					const file = inputEl && inputEl.files && inputEl.files[0];
					if (inputEl) inputEl.value = "";
					if (!file) {
						setErr("No file selected");
						return;
					}
					setMsg("Reading file for import…");
					file.text().then((text) => {
						let parsed;
						try {
							parsed = JSON.parse(text);
						} catch (e) {
							throw new Error("Invalid JSON: " + (e instanceof Error ? e.message : String(e)));
						}
						if (!Array.isArray(parsed)) throw new Error("Expected an array of teams");
						const cleanTeams = parsed.map((t, idx) => ({
							id: String(t?.id || "team-" + Date.now() + "-" + idx).trim(),
							name: String(t?.name || "Untitled Team").trim(),
							agents: Array.isArray(t?.agents) ? t.agents.map((s) => String(s).trim()).filter(Boolean) : []
						}));
						return call("setTeamsImport", cleanTeams).catch((rpcErr) => {
							const errMsg = rpcErr instanceof Error ? rpcErr.message : String(rpcErr);
							if (errMsg.includes("setTeamsImport") || errMsg.includes("method-unavailable")) return call("setTeams", cleanTeams);
							throw rpcErr;
						}).then((v) => {
							setMsg("Imported and saved " + cleanTeams.length + " team(s)");
							setTeams(cleanTeams);
							setErr(null);
							return v;
						});
					}).catch((e) => {
						setMsg(null);
						setErr(e instanceof Error ? e.message : String(e));
					});
				};
				const slugOwners = {};
				for (const t of teams) for (const slug of t.agents ?? []) if (slugOwners[slug] === void 0) slugOwners[slug] = t.id;
				const q = search.trim().toLowerCase();
				const matchesSearch = (a) => !q || a.slug.toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || (a.description ?? "").toLowerCase().includes(q);
				const agentChip = (a, teamId, assigned) => {
					return createElement("button", {
						key: a.slug,
						type: "button",
						className: "arp-set-agent" + (assigned ? " arp-set-agent-on" : ""),
						title: assigned ? "Remove from team" : "Add to team",
						onClick: () => toggleAgent(teamId, a.slug)
					}, a.emoji || "🤖", " ", a.name);
				};
				const teamQ = teamSearch.trim().toLowerCase();
				const matchesTeam = (t) => !teamQ || t.name.toLowerCase().includes(teamQ);
				const visibleTeams = teams.filter(matchesTeam);
				const teamCards = visibleTeams.map((t) => {
					const isCollapsed = collapsed[t.id] !== true;
					const assignedToThis = agents.filter((a) => slugOwners[a.slug] === t.id && matchesSearch(a));
					const unassigned = agents.filter((a) => slugOwners[a.slug] === void 0 && matchesSearch(a));
					return createElement("div", {
						key: t.id,
						className: "arp-set-card" + (isCollapsed ? " arp-set-card-collapsed" : "")
					}, createElement("div", { className: "arp-set-card-head" }, createElement("button", {
						type: "button",
						className: "arp-set-collapse",
						title: isCollapsed ? "Expand team" : "Collapse team",
						onClick: () => setCollapsed((prev) => ({
							...prev,
							[t.id]: !prev[t.id]
						}))
					}, isCollapsed ? "▸" : "▾"), createElement("input", {
						className: "arp-set-name",
						value: t.name,
						placeholder: "Team name",
						onChange: (e) => renameTeam(t.id, e.target.value)
					}), createElement("button", {
						type: "button",
						className: "arp-set-btn arp-set-btn-danger",
						onClick: () => removeTeam(t.id)
					}, "Delete")), createElement("div", { className: "arp-set-agents" }, assignedToThis.map((a) => agentChip(a, t.id, true)), unassigned.map((a) => agentChip(a, t.id, false))));
				});
				const presetQ = presetSearch.trim().toLowerCase();
				const filteredPresets = presets.filter((p) => !presetQ || p.slug.toLowerCase().includes(presetQ) || p.name.toLowerCase().includes(presetQ) || (p.description ?? "").toLowerCase().includes(presetQ));
				const filteredSlugs = filteredPresets.map((p) => p.slug);
				const allFilteredSelected = filteredSlugs.length > 0 && filteredSlugs.every((s) => selectedPresetSlugs.includes(s));
				const someFilteredSelected = !allFilteredSelected && filteredSlugs.some((s) => selectedPresetSlugs.includes(s));
				const toggleSelectAll = () => {
					if (allFilteredSelected) setSelectedPresetSlugs((prev) => prev.filter((s) => !filteredSlugs.includes(s)));
					else setSelectedPresetSlugs((prev) => Array.from(/* @__PURE__ */ new Set([...prev, ...filteredSlugs])));
				};
				const togglePresetSelection = (slug) => {
					setSelectedPresetSlugs((prev) => prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]);
				};
				const pct = progress.total > 0 ? Math.min(100, Math.round(progress.current / progress.total * 100)) : 0;
				const isBusy = syncing || bulkDeleting || deletingSlug !== null || progress.active;
				const progressBar = progress.active ? createElement("div", {
					key: "progress-box",
					className: "arp-progress-box"
				}, createElement("div", { className: "arp-progress-info" }, createElement("div", { className: "arp-progress-title" }, progress.remaining > 0 ? createElement("span", { className: "arp-progress-spinner" }) : "✓ ", progress.title), createElement("div", { className: "arp-progress-stats" }, createElement("span", { className: "arp-progress-count" }, progress.current + " / " + progress.total), createElement("span", { className: "arp-progress-pct" }, " (" + pct + "%)"))), createElement("div", { className: "arp-progress-track" }, createElement("div", {
					className: "arp-progress-bar",
					style: { width: pct + "%" }
				})), createElement("div", { className: "arp-progress-detail" }, createElement("span", { className: "arp-progress-item" }, progress.remaining > 0 ? ["Processing: ", createElement("strong", { key: "item" }, progress.currentItem)] : "All operations finished"), createElement("span", { className: "arp-progress-remaining" }, progress.remaining > 0 ? progress.remaining + " remaining" : "Complete"))) : null;
				const presetCards = filteredPresets.map((p) => {
					const isSelected = selectedPresetSlugs.includes(p.slug);
					return createElement("div", {
						key: p.slug,
						className: "arp-preset-card" + (isSelected ? " arp-preset-card-selected" : "")
					}, createElement("div", { className: "arp-preset-head" }, createElement("div", { className: "arp-preset-title" }, createElement("input", {
						type: "checkbox",
						className: "arp-preset-checkbox",
						checked: isSelected,
						disabled: isBusy,
						onChange: () => togglePresetSelection(p.slug),
						title: isSelected ? "Deselect preset" : "Select preset for bulk deletion"
					}), p.name, createElement("span", { className: "arp-preset-slug" }, " (" + p.slug + ")")), createElement("div", { className: "arp-preset-actions" }, createElement("div", { className: "arp-preset-badges" }, (p.locations || []).map((loc) => createElement("span", {
						key: loc,
						className: "arp-preset-badge" + (loc === "workspace" ? " arp-preset-badge-ws" : " arp-preset-badge-global")
					}, loc))), createElement("button", {
						type: "button",
						className: "arp-set-btn arp-set-btn-danger",
						disabled: isBusy,
						onClick: () => deletePresetItem(p.slug)
					}, deletingSlug === p.slug ? "Deleting…" : "Delete"))), p.description ? createElement("div", { className: "arp-preset-desc" }, p.description) : null);
				});
				return createElement("div", { className: "arp-set" }, createElement("div", { className: "arp-set-head" }, createElement("h2", { className: "arp-set-title" }, tab === "presets" ? "Installed Presets" : "Agent Teams"), props && typeof props.close === "function" ? createElement("button", {
					type: "button",
					className: "arp-set-btn",
					onClick: props.close
				}, "Close") : null, tab === "teams" ? createElement("div", { className: "arp-set-actions" }, createElement("button", {
					type: "button",
					className: "arp-set-btn",
					onClick: exportTeams
				}, "Export"), createElement("button", {
					type: "button",
					className: "arp-set-btn",
					onClick: () => {
						if (fileRef.current) fileRef.current.click();
					}
				}, "Import"), createElement("input", {
					ref: fileRef,
					type: "file",
					accept: ".json,application/json",
					style: { display: "none" },
					onChange: importTeams
				}), createElement("button", {
					type: "button",
					className: "arp-set-btn",
					onClick: addTeam
				}, "New team"), createElement("button", {
					type: "button",
					className: "arp-set-btn arp-set-btn-primary",
					onClick: save
				}, "Save")) : createElement("div", { className: "arp-set-actions" }, createElement("label", { style: {
					display: "inline-flex",
					alignItems: "center",
					gap: "4px",
					fontSize: "11px",
					color: "var(--dsw-alias-label-secondary)",
					cursor: isBusy ? "not-allowed" : "pointer",
					userSelect: "none"
				} }, createElement("input", {
					type: "checkbox",
					checked: overwrite,
					disabled: isBusy,
					onChange: (e) => setOverwrite(e.target.checked)
				}), "Overwrite"), createElement("button", {
					type: "button",
					className: "arp-set-btn",
					disabled: isBusy,
					onClick: convertPresets,
					title: "Convert all .dsh/agents into DSH agent presets"
				}, syncing ? "Converting…" : "Convert to Presets"), createElement("button", {
					type: "button",
					className: "arp-set-btn",
					disabled: presetsLoading || isBusy,
					onClick: loadPresets,
					title: "Refresh installed presets"
				}, presetsLoading ? "Refreshing…" : "Refresh"))), createElement("div", { className: "arp-set-tabs" }, createElement("button", {
					type: "button",
					className: "arp-set-tab" + (tab === "teams" ? " arp-set-tab-active" : ""),
					onClick: () => setTab("teams")
				}, "Agent Teams (" + teams.length + ")"), createElement("button", {
					type: "button",
					className: "arp-set-tab" + (tab === "presets" ? " arp-set-tab-active" : ""),
					onClick: () => {
						setTab("presets");
						loadPresets();
					}
				}, "Installed Presets (" + presets.length + ")")), tab === "teams" ? [
					createElement("div", {
						key: "search-teams",
						className: "arp-set-search-block"
					}, createElement("label", { className: "arp-set-search-label" }, "Filter teams"), createElement("input", {
						className: "arp-set-search arp-set-teamsearch",
						type: "search",
						placeholder: "Search teams…",
						value: teamSearch,
						onChange: (e) => setTeamSearch(e.target.value)
					})),
					createElement("div", {
						key: "search-agents",
						className: "arp-set-search-block"
					}, createElement("label", { className: "arp-set-search-label" }, "Filter agents"), createElement("input", {
						className: "arp-set-search",
						type: "search",
						placeholder: "Search agents…",
						value: search,
						onChange: (e) => setSearch(e.target.value)
					})),
					createElement("div", {
						key: "note-teams",
						className: "arp-set-note"
					}, "Create teams and click agents to assign them. These assignments are the only source of the picker’s division grouping. Agents you remove from .dsh/agents drop out automatically; re-adding one re-joins its team."),
					err ? createElement("div", {
						key: "err",
						className: "arp-set-err"
					}, "Error: " + err) : null,
					msg ? createElement("div", {
						key: "msg",
						className: "arp-set-msg"
					}, msg) : null,
					teams.length === 0 ? createElement("div", {
						key: "empty-teams",
						className: "arp-set-empty"
					}, agents.length ? "No teams yet — create one above." : "Loading roster…") : visibleTeams.length === 0 ? createElement("div", {
						key: "empty-match",
						className: "arp-set-empty"
					}, "No teams match — adjust the team search.") : teamCards
				] : [
					progressBar,
					createElement("div", {
						key: "search-presets",
						className: "arp-set-search-block"
					}, createElement("label", { className: "arp-set-search-label" }, "Filter presets"), createElement("input", {
						className: "arp-set-search",
						type: "search",
						placeholder: "Search installed presets by name or slug…",
						value: presetSearch,
						onChange: (e) => setPresetSearch(e.target.value)
					})),
					createElement("div", {
						key: "note-presets",
						className: "arp-set-note"
					}, "Agent presets installed in workspace (.dsh/.agent-presets) and global (~/.dsh/.agent-presets). Presets are selected directly from DSH’s top Mode/Preset dropdown. Deleting removes the preset from both locations."),
					filteredPresets.length > 0 ? createElement("div", {
						key: "presets-toolbar",
						className: "arp-preset-toolbar"
					}, createElement("div", { className: "arp-preset-toolbar-left" }, createElement("label", { className: "arp-preset-select-all" }, createElement("input", {
						type: "checkbox",
						className: "arp-preset-checkbox",
						checked: allFilteredSelected,
						disabled: isBusy,
						ref: (el) => {
							if (el) el.indeterminate = someFilteredSelected;
						},
						onChange: toggleSelectAll
					}), allFilteredSelected ? "Deselect all" : "Mark all (" + filteredPresets.length + ")"), selectedPresetSlugs.length > 0 ? createElement("span", { className: "arp-preset-count-badge" }, selectedPresetSlugs.length + " selected") : null), selectedPresetSlugs.length > 0 ? createElement("div", { className: "arp-preset-actions" }, createElement("button", {
						type: "button",
						className: "arp-set-btn arp-set-btn-danger",
						disabled: isBusy,
						onClick: deleteSelectedPresets,
						title: "Delete " + selectedPresetSlugs.length + " selected preset(s)"
					}, bulkDeleting ? "Deleting…" : "Delete Selected (" + selectedPresetSlugs.length + ")"), createElement("button", {
						type: "button",
						className: "arp-set-btn",
						disabled: isBusy,
						onClick: () => setSelectedPresetSlugs([])
					}, "Clear")) : null) : null,
					err ? createElement("div", {
						key: "err",
						className: "arp-set-err"
					}, "Error: " + err) : null,
					msg ? createElement("div", {
						key: "msg",
						className: "arp-set-msg"
					}, msg) : null,
					presets.length === 0 ? createElement("div", {
						key: "empty-presets",
						className: "arp-set-empty"
					}, presetsLoading ? "Loading presets…" : "No presets installed yet — click \"Convert to Presets\" above to generate them.") : filteredPresets.length === 0 ? createElement("div", {
						key: "empty-preset-match",
						className: "arp-set-empty"
					}, "No presets match your search.") : presetCards
				]);
			}
			const atSource = {
				trigger: "@",
				name: "agent-roster",
				order: 10,
				candidates(_session, req) {
					const query = (req && req.query) ?? "";
					const needle = String(query).toLowerCase().replace(/^@/, "");
					const list = (cachedRoster.agents ?? []).filter((a) => !needle || a.slug.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle)).slice(0, 50).map((a) => ({
						name: a.slug,
						label: `${a.emoji || "🤖"} ${a.name}`,
						description: a.description || a.usecase || `@${a.slug}`,
						section: "Custom Agents"
					}));
					if (list.length > 0 || cachedRoster.ready) return Promise.resolve(list);
					return call("getState", sessionCwd()).then((v) => {
						if (v && v.agents) cachedRoster = v;
						return (cachedRoster.agents ?? []).filter((a) => !needle || a.slug.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle)).slice(0, 50).map((a) => ({
							name: a.slug,
							label: `${a.emoji || "🤖"} ${a.name}`,
							description: a.description || a.usecase || `@${a.slug}`,
							section: "Custom Agents"
						}));
					}, () => []);
				},
				warm() {
					call("getState", sessionCwd()).then((v) => {
						if (v && v.agents) cachedRoster = v;
					}).catch(() => {});
				},
				onPick(pick) {
					return { text: `@${pick.candidate.name} ` };
				}
			};
			const slashSource = {
				trigger: "/",
				name: "custom-commands",
				order: 10,
				candidates(_session, req) {
					const query = (req && req.query) ?? "";
					const needle = String(query).toLowerCase().replace(/^\//, "");
					const list = (cachedRoster.commands ?? []).filter((c) => !needle || c.id.toLowerCase().includes(needle) || c.description && c.description.toLowerCase().includes(needle)).slice(0, 50).map((c) => ({
						name: c.id,
						label: `/${c.id}`,
						description: c.description || c.argumentHint || `/${c.id}`,
						section: "Teamwork Commands"
					}));
					if (list.length > 0 || cachedRoster.ready) return Promise.resolve(list);
					return call("getState", sessionCwd()).then((v) => {
						if (v && v.commands) cachedRoster = v;
						return (cachedRoster.commands ?? []).filter((c) => !needle || c.id.toLowerCase().includes(needle) || c.description && c.description.toLowerCase().includes(needle)).slice(0, 50).map((c) => ({
							name: c.id,
							label: `/${c.id}`,
							description: c.description || c.argumentHint || `/${c.id}`,
							section: "Teamwork Commands"
						}));
					}, () => []);
				},
				warm() {
					call("getState", sessionCwd()).then((v) => {
						if (v && v.commands) cachedRoster = v;
					}).catch(() => {});
				},
				onPick(pick) {
					return { text: `/${pick.candidate.name} ` };
				}
			};
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "dsh-custom-agents",
				order: 15,
				label: () => "Agent Teams"
			}, (props) => createElement(TeamsPanel, { ...props })));
			ctx.slots.inject("conversation.input.left", () => {
				return ctx.slots.register({
					name: "conversation.input.left",
					id: "dsh-custom-agents",
					order: 100
				}, () => createElement(RosterPicker));
			});
			const inputTriggers = ctx.get("inputTriggers");
			if (inputTriggers && typeof inputTriggers.registerSource === "function") ctx.effect(() => {
				const d1 = inputTriggers.registerSource(atSource);
				const d2 = inputTriggers.registerSource(slashSource);
				return () => {
					try {
						if (typeof d1 === "function") d1();
					} catch {}
					try {
						if (typeof d2 === "function") d2();
					} catch {}
				};
			}, "dsh-custom-agents: @-and-/-triggers");
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		exports.tooltipLabel = tooltipLabel;
		return module.exports;
	}
});
