import { buildPresetDefinition, deleteAgentPreset, deleteAgentPresets, listAllPresets, syncAllPresets } from "./presets.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineTool } from "@deepseek-ai/dsh-tools";
import Schema from "@deepseek-ai/schemastery";
//#region src/parse.mjs
const DEFAULT_EMOJI = "🤖";
const AGENT_FM_RE = /^---\r?\n([\s\S]*?)\r?\n---\s*/;
function frontmatterField(text, key) {
	const block = AGENT_FM_RE.exec(String(text ?? ""));
	if (!block) return void 0;
	const m = new RegExp(`^${key}:[ \\t]*(.*)$`, "m").exec(block[1]);
	if (!m) return void 0;
	return m[1].trim().replace(/^['"]|['"]$/g, "");
}
function parseAgentFile(slug, text) {
	const raw = typeof text === "string" ? text : "";
	const out = {
		slug,
		name: slug,
		emoji: DEFAULT_EMOJI,
		description: "",
		usecase: "",
		body: raw
	};
	if (!raw) return out;
	const fmName = frontmatterField(raw, "name");
	const fmDescription = frontmatterField(raw, "description");
	const fmUsecase = frontmatterField(raw, "usecase");
	if (fmName !== void 0) {
		const sp = fmName.search(/\s/);
		if (sp < 0) out.name = fmName;
		else {
			out.emoji = fmName.slice(0, sp);
			out.name = fmName.slice(sp + 1).trim();
		}
	}
	if (fmDescription !== void 0) out.description = fmDescription;
	if (fmUsecase !== void 0) out.usecase = fmUsecase;
	if (out.name === slug) {
		const title = raw.match(/^#\s+(.+?)\s+Agent Instructions\s*$/m);
		if (title) out.name = title[1].trim();
	}
	if (out.emoji === DEFAULT_EMOJI) {
		const core = raw.match(/You are the\s+(\S+)\s+(.+?)\./m);
		const mandate = raw.match(/You are \*\*(.+?)\*\*/m);
		if (core) {
			out.emoji = core[1];
			if (out.name === slug) out.name = core[2].trim();
		} else if (mandate) {
			const inner = mandate[1].trim();
			const sp = inner.lastIndexOf(" ");
			if (sp > 0) {
				if (out.name === slug) out.name = inner.slice(0, sp).replace(/\*+/g, "").trim();
				out.emoji = inner.slice(sp + 1);
			}
		}
	}
	if (!out.emoji) out.emoji = DEFAULT_EMOJI;
	if (fmDescription === void 0 && !out.description) {
		const mission = raw.match(/Your mission is\s+(.+?)\./m);
		if (mission) out.description = mission[1].trim();
	}
	if (fmUsecase === void 0 && !out.usecase) {
		const usecase = raw.match(/[-*]\s*\*\*Process Awareness\*\*:\s*(.+)/m);
		if (usecase) out.usecase = usecase[1].trim();
	}
	return out;
}
const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---\s*/;
function stripFrontmatter(text) {
	return String(text ?? "").replace(FRONTMATTER_RE, "");
}
function validateCommandName(name) {
	return /^[a-z][a-z0-9_-]*$/.test(name);
}
function parseCommandFile(id, text) {
	const raw = typeof text === "string" ? text : "";
	const out = {
		id,
		name: id,
		description: "",
		argumentHint: "",
		body: ""
	};
	if (!raw) return out;
	const desc = raw.match(/^description:\s*(.+)$/m);
	if (desc) out.description = desc[1].trim().replace(/^['"]|['"]$/g, "");
	const hint = raw.match(/^argument-hint:\s*(.+)$/m);
	if (hint) out.argumentHint = hint[1].trim();
	out.body = stripFrontmatter(raw).trim();
	return out;
}
//#endregion
//#region src/roster-store.ts
/** Service key under which apply() provides the store (template pattern: ctx.reflect.provide). */
const ROSTER_SERVICE = "agentRosterStore";
const SETTINGS_NAMESPACE = "dsh-custom-agents";
/** schemastery schema: { teams: [{ id, name, agents: [slug] }], selectedByWorkspace: { [workspaceRoot]: slug } } */
const teamsSchema = Schema.object({
	teams: Schema.array(Schema.object({
		id: Schema.string().required(),
		name: Schema.string().required(),
		agents: Schema.array(Schema.string()).default([])
	})).default([]),
	selectedByWorkspace: Schema.dict(Schema.string()).default({})
});
function createRosterStore(ctx) {
	const state = {
		selected: null,
		agents: [],
		commands: [],
		ready: false,
		errors: [],
		workspaceRoot: null
	};
	let commandDisposers = [];
	let refreshTimer = null;
	let teamsScope = null;
	let liveAgentPresetsService = null;
	const registeredPresetDisposers = /* @__PURE__ */ new Map();
	function resolveAgentPresetsService() {
		if (liveAgentPresetsService) return liveAgentPresetsService;
		try {
			if (typeof ctx.reflect?.get === "function") {
				const found = ctx.reflect.get("agentPresets");
				if (found) return found;
			}
		} catch {}
		if (typeof ctx.get === "function") try {
			const found = ctx.get("agentPresets");
			if (found) return found;
		} catch {}
		return null;
	}
	function resolveWorkspaceRoot(provided) {
		if (provided) return provided;
		return state.workspaceRoot ?? void 0;
	}
	function settingsFilePath() {
		const dshDir = process.env.DSH_HOME ?? path.join(os.homedir(), ".dsh");
		return path.join(dshDir, "dsh-custom-agents-settings.json");
	}
	function settingsAssignment() {
		const map = {};
		try {
			const value = readRosterSettings();
			for (const team of value?.teams ?? []) for (const slug of team.agents ?? []) map[slug] = team.name;
		} catch {}
		return map;
	}
	let hydrationRoot = null;
	function readRosterSettings() {
		let scopeTeams;
		let scopeSelected;
		if (teamsScope && typeof teamsScope.get === "function") try {
			const v = teamsScope.get();
			if (v && typeof v === "object") {
				if (Array.isArray(v.teams) && v.teams.length > 0) scopeTeams = v.teams;
				if (v.selectedByWorkspace && typeof v.selectedByWorkspace === "object") scopeSelected = v.selectedByWorkspace;
			}
		} catch {}
		let fileTeams = [];
		let fileSelected = {};
		try {
			const file = settingsFilePath();
			if (fs.existsSync(file)) {
				const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
				if (parsed && typeof parsed === "object") {
					if (Array.isArray(parsed.teams)) fileTeams = parsed.teams;
					if (parsed.selectedByWorkspace && typeof parsed.selectedByWorkspace === "object") fileSelected = parsed.selectedByWorkspace;
				}
			}
		} catch (e) {
			state.errors.push("readRosterSettings: " + (e instanceof Error ? e.message : String(e)));
		}
		return {
			teams: scopeTeams ?? fileTeams,
			selectedByWorkspace: {
				...fileSelected,
				...scopeSelected ?? {}
			}
		};
	}
	function persistSettings(settings) {
		try {
			const file = settingsFilePath();
			const dir = path.dirname(file);
			if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
			fs.writeFileSync(file, JSON.stringify(settings, null, 2), "utf8");
		} catch (e) {
			state.errors.push("persistSettings: " + (e instanceof Error ? e.message : String(e)));
		}
		try {
			if (teamsScope && typeof teamsScope.update === "function") teamsScope.update(settings).catch(() => {});
		} catch {}
	}
	function persistSelected(slug) {
		const root = state.workspaceRoot;
		if (!root) return;
		const settings = readRosterSettings();
		const map = { ...settings.selectedByWorkspace ?? {} };
		if (slug) map[root] = slug;
		else delete map[root];
		persistSettings({
			teams: settings.teams,
			selectedByWorkspace: map
		});
	}
	function hydrateSelected(root) {
		if (!root) return;
		const persisted = readRosterSettings().selectedByWorkspace?.[root];
		state.selected = persisted && agentBySlug(persisted) ? persisted : null;
	}
	function ensureLazyPresetActivation(service) {
		if (!service || service.__lazyPresetHooked) return;
		service.__lazyPresetHooked = true;
		const originalRetain = typeof service.retain === "function" ? service.retain.bind(service) : null;
		if (originalRetain) service.retain = async function(id) {
			const rec = this.definitions?.get(id);
			if (rec && rec.generation === void 0 && typeof rec._activateLazy === "function") try {
				await rec._activateLazy();
			} catch (err) {
				rec.broken = err instanceof Error ? err.message : String(err);
			}
			return originalRetain(id);
		};
	}
	function registerLazyPreset(service, agent, order) {
		ensureLazyPresetActivation(service);
		const slug = agent.slug;
		const def = buildPresetDefinition(agent, order);
		if (service.definitions && typeof service.definitions.set === "function") {
			const record = {
				config: def,
				context: service.ctx || ctx,
				ready: Promise.resolve(),
				generation: void 0,
				_activateLazy: async function() {
					if (this.generation !== void 0) return;
					if (typeof service.activate === "function") await service.activate(this);
				}
			};
			service.definitions.set(slug, record);
			const unregister = async () => {
				service.definitions.delete(slug);
				if (record.generation !== void 0) {
					record.generation.retired = true;
					await service.collect?.(record.generation)?.catch?.(() => {});
				}
			};
			registeredPresetDisposers.set(slug, unregister);
			return unregister;
		} else if (typeof service.register === "function") {
			let unregFn = async () => {};
			service.register(def).then((unreg) => {
				if (typeof unreg === "function") {
					unregFn = unreg;
					registeredPresetDisposers.set(slug, unreg);
				}
			}).catch(() => {});
			return async () => {
				await unregFn();
			};
		}
		return async () => {};
	}
	async function restoreDiskPresetsToRegistry(root) {
		const service = resolveAgentPresetsService();
		if (!service) return;
		try {
			ensureLazyPresetActivation(service);
			const diskPresets = await listAllPresets(root);
			for (let i = 0; i < diskPresets.length; i++) {
				const p = diskPresets[i];
				if (registeredPresetDisposers.has(p.slug) || (service.definitions?.has(p.slug) ?? false)) continue;
				const agent = agentBySlug(p.slug);
				if (agent) try {
					registerLazyPreset(service, agent, 100 + i);
				} catch {}
			}
		} catch {}
	}
	let activeRefreshPromise = null;
	async function refreshRoster(cwd) {
		if (activeRefreshPromise) return activeRefreshPromise;
		activeRefreshPromise = doRefreshRoster(cwd).finally(() => {
			activeRefreshPromise = null;
		});
		return activeRefreshPromise;
	}
	async function doRefreshRoster(cwd) {
		const root = resolveWorkspaceRoot(cwd);
		state.workspaceRoot = root ?? null;
		const opts = root ? { cwd: root } : void 0;
		const agents = [];
		const errors = [];
		try {
			const target = await ctx.fs.resolve(".dsh/agents", opts);
			const mdEntries = (await ctx.fs.listDir(target)).filter((e) => (e.type === "file" || !e.type) && e.name.endsWith(".md"));
			const BATCH = 32;
			for (let i = 0; i < mdEntries.length; i += BATCH) {
				const chunk = mdEntries.slice(i, i + BATCH);
				await Promise.all(chunk.map(async (entry) => {
					const id = entry.name.replace(/\.md$/, "");
					try {
						const text = await ctx.fs.readText(entry.target);
						agents.push(parseAgentFile(id, text));
					} catch (error) {
						errors.push(`.dsh/agents/${entry.name}: ${error instanceof Error ? error.message : String(error)}`);
					}
				}));
			}
		} catch (error) {
			errors.push(`.dsh/agents: ${error instanceof Error ? error.message : String(error)}`);
		}
		agents.sort((a, b) => a.slug.localeCompare(b.slug));
		const commandDirs = [".dsh/commands", ".dsh/skills/teamwork/commands"];
		try {
			const skillsTarget = await ctx.fs.resolve(".dsh/skills", opts);
			const skillEntries = await ctx.fs.listDir(skillsTarget);
			for (const se of skillEntries) if (se.type === "directory" || se.type === "dir") {
				const skillCmdDir = `.dsh/skills/${se.name}/commands`;
				if (!commandDirs.includes(skillCmdDir)) commandDirs.push(skillCmdDir);
			}
		} catch {}
		const commandMap = /* @__PURE__ */ new Map();
		for (const dir of commandDirs) try {
			const target = await ctx.fs.resolve(dir, opts);
			const mdEntries = (await ctx.fs.listDir(target)).filter((e) => (e.type === "file" || !e.type) && e.name.endsWith(".md"));
			const BATCH = 32;
			for (let i = 0; i < mdEntries.length; i += BATCH) {
				const chunk = mdEntries.slice(i, i + BATCH);
				await Promise.all(chunk.map(async (entry) => {
					const id = entry.name.replace(/\.md$/, "");
					if (!validateCommandName(id)) {
						errors.push(`command name invalid: ${id}`);
						return;
					}
					if (commandMap.has(id)) return;
					try {
						const text = await ctx.fs.readText(entry.target);
						if (!commandMap.has(id)) commandMap.set(id, parseCommandFile(id, text));
					} catch (error) {
						errors.push(`${dir}/${entry.name}: ${error instanceof Error ? error.message : String(error)}`);
					}
				}));
			}
		} catch (error) {
			if (dir === ".dsh/commands" && !String(error).includes("ENOENT")) errors.push(`${dir}: ${error instanceof Error ? error.message : String(error)}`);
		}
		const commands = Array.from(commandMap.values()).sort((a, b) => a.id.localeCompare(b.id));
		const settingsMap = settingsAssignment();
		state.agents = agents.map((a) => ({
			...a,
			division: settingsMap[a.slug] ?? "Other"
		}));
		state.commands = commands;
		state.errors = errors;
		state.ready = true;
		if (hydrationRoot !== state.workspaceRoot) {
			hydrationRoot = state.workspaceRoot;
			hydrateSelected(state.workspaceRoot ?? void 0);
		}
		syncCommands();
		restoreDiskPresetsToRegistry(state.workspaceRoot ?? void 0).catch(() => {});
		scheduleRetry();
	}
	async function ensureRoster(cwd) {
		const root = resolveWorkspaceRoot(cwd);
		if (state.workspaceRoot === null || root && root !== state.workspaceRoot) await refreshRoster(root);
		else if (activeRefreshPromise) await activeRefreshPromise;
	}
	function syncCommands() {
		for (const dispose of commandDisposers) try {
			dispose();
		} catch {}
		commandDisposers = [];
		for (const command of state.commands) try {
			commandDisposers.push(ctx.commands.register({
				name: command.id,
				description: command.description || `Workspace command ${command.id}`,
				input: command.argumentHint ? { hint: command.argumentHint } : void 0,
				handler: async () => ({
					kind: "success",
					text: command.body || `(${command.id} has no action steps)`
				})
			}));
		} catch (error) {
			state.errors.push(`command ${command.id}: ${error instanceof Error ? error.message : String(error)}`);
		}
	}
	function scheduleRetry() {
		if (state.agents.length > 0 && state.commands.length > 0) return;
		if (refreshTimer !== null) return;
		refreshTimer = setTimeout(() => {
			refreshTimer = null;
			refreshRoster().catch(() => {});
		}, 5e3);
	}
	function teammatesOf(agent) {
		const div = agent.division ?? "Other";
		return state.agents.filter((a) => (a.division ?? "Other") === div && a.slug !== agent.slug);
	}
	function otherTeamsOf(agent) {
		const div = agent.division ?? "Other";
		const map = {};
		for (const a of state.agents) {
			if ((a.division ?? "Other") === div) continue;
			(map[a.division ?? "Other"] ??= []).push({
				slug: a.slug,
				name: a.name
			});
		}
		return map;
	}
	function teammateLines(list) {
		if (!list.length) return "(no other agents in this team)";
		return list.map((a) => `- ${a.emoji} ${a.name} (slug: ${a.slug})\n  description: ${a.description || "(none)"}\n  usecase: ${a.usecase || "(none)"}`).join("\n");
	}
	function otherTeamLines(map) {
		const entries = Object.entries(map);
		if (!entries.length) return "(no other teams)";
		return entries.map(([div, members]) => `- ${div}: ${members.map((m) => `${m.name} (${m.slug})`).join(", ")}`).join("\n");
	}
	/** v0.8.3: escape `{` before `{` to prevent template injection in persona (same as reference plugin). */
	function sanitize(text) {
		return text.replace(/\{(?=\{)/g, "{​");
	}
	function delegationPacket(agent, task) {
		const own = agent.division ?? "Other";
		return [
			"You are being delegated work. Follow your own instructions below.",
			"",
			"<agent-instructions>",
			agent.body,
			"</agent-instructions>",
			"",
			`=== YOUR TEAM: ${own} ===`,
			`You are being called from the "${own}" team.`,
			"",
			"=== YOUR TEAMMATES (same team as you — you may call them directly) ===",
			teammateLines(teammatesOf(agent)),
			"",
			"=== OTHER TEAMS (you may call these agents cross-team when needed) ===",
			otherTeamLines(otherTeamsOf(agent)),
			"",
			"=== AVAILABLE DELEGATION TOOLS ===",
			"list_experts(division?) - list available experts (optionally by team). describe_expert(slug) - see an expert description + use case. summon_expert(expert, task) - summon one expert by slug (works across teams). get_team(agentSlug) - see a team, its teammates, and the other teams. Use these to find and call the right agent, including from other teams.",
			"",
			"=== YOUR TASK ===",
			task
		].join("\n");
	}
	function agentBySlug(slug) {
		const needle = String(slug ?? "").toLowerCase();
		return state.agents.find((a) => a.slug.toLowerCase() === needle);
	}
	function commandById(id) {
		const needle = String(id ?? "").toLowerCase();
		return state.commands.find((c) => c.id.toLowerCase() === needle);
	}
	function expandMentions(text) {
		return text;
	}
	function routeSelected(text) {
		return text;
	}
	function isSubagent(agent) {
		return agent?.session?.header?.parentSession !== void 0;
	}
	function requireParent(exec) {
		if (isSubagent(exec?.agent ?? exec)) throw new Error("subagents cannot summon other experts or delegate work");
	}
	const DELEGATION_TOOL_DENY = [
		"summon_expert",
		"summon_experts",
		"list_experts",
		"describe_expert",
		"get_team"
	];
	function pickContinuableProvider() {
		if (!ctx.subagents) return void 0;
		const list = ctx.subagents.list() || [];
		const capable = (name) => Boolean(ctx.subagents.getProvider?.(name)?.prepareContinuable);
		for (const preferred of ["spawn", "fork"]) if (list.includes(preferred) && capable(preferred)) return preferred;
		for (const name of list) if (capable(name)) return name;
	}
	function pickProvider() {
		if (!ctx.subagents) return void 0;
		const list = ctx.subagents.list() || [];
		for (const preferred of [
			"spawn",
			"fork",
			"acp"
		]) if (list.includes(preferred)) return preferred;
		return list[0];
	}
	function outputText(output) {
		return (output ?? []).filter((b) => b && b.type === "text").map((b) => b.text).join("\n").slice(0, 4e3);
	}
	function buildAgentPersona(agent) {
		const own = agent.division ?? "Other";
		const teammates = teammateLines(teammatesOf(agent));
		const otherTeams = otherTeamLines(otherTeamsOf(agent));
		return [
			sanitize(agent.body),
			"",
			`=== YOUR TEAM: ${own} ===`,
			`You are being called from the "${own}" team.`,
			"",
			"=== YOUR TEAMMATES (same team as you — you may call them directly) ===",
			teammates,
			"",
			"=== OTHER TEAMS (you may call these agents cross-team when needed) ===",
			otherTeams
		].join("\n");
	}
	async function summonOne(agent, task, exec) {
		const cleanTask = String(task ?? "").slice(0, 2e3);
		const persona = buildAgentPersona(agent);
		const continuableProvider = pickContinuableProvider();
		if (continuableProvider) try {
			const providerObj = ctx.subagents?.getProvider?.(continuableProvider);
			const hasPersona = Boolean(providerObj?.capabilities?.persona);
			await ctx.subagents.startContinuable({
				provider: continuableProvider,
				label: `expert:${agent.slug}`,
				request: {
					prompt: [{
						type: "text",
						text: cleanTask
					}],
					...hasPersona ? { persona } : {},
					parent: exec.agent,
					toolFilter: { deny: DELEGATION_TOOL_DENY }
				},
				signal: exec.signal
			});
			return {
				expert: agent.name,
				answer: `${agent.emoji} ${agent.name} has been spawned as a chat-able subagent. You can continue the conversation with them directly in the side panel.`
			};
		} catch {}
		const provider = pickProvider();
		if (!provider) throw new Error("no subagent provider available");
		const run = await ctx.subagents.start(provider, {
			label: `expert:${agent.slug}`,
			prompt: [{
				type: "text",
				text: cleanTask
			}],
			persona,
			parent: exec.agent,
			signal: exec.signal,
			toolFilter: { deny: DELEGATION_TOOL_DENY }
		});
		let result;
		try {
			result = await run.result;
		} finally {
			try {
				await run.dispose();
			} catch {}
		}
		return {
			expert: agent.name,
			answer: outputText(result.output) || "(the expert produced no output)"
		};
	}
	async function mapPool(items, concurrency, fn) {
		const results = new Array(items.length);
		let index = 0;
		async function worker() {
			while (index < items.length) {
				const i = index++;
				results[i] = await fn(items[i]);
			}
		}
		const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
		await Promise.all(workers);
		return results;
	}
	function execSessionCwd(exec) {
		return exec?.agent?.session?.header?.cwd ?? exec?.agent?.session?.cwd;
	}
	function buildTools() {
		return [
			defineTool({
				name: "list_experts",
				description: "List the expert agents available in this workspace roster (from .dsh/agents), grouped by team division. Use before summoning.",
				parameters: { division: {
					type: "string",
					description: "Optional case-insensitive filter on slug, name, description, or division (team)."
				} },
				output: {
					schema: {
						type: "object",
						additionalProperties: true
					},
					render(args, value) {
						const lines = (value.agents ?? []).map((a) => `${a.emoji} ${a.name} (slug: ${a.slug})${a.division ? " [" + a.division + "]" : ""}${a.description ? " - " + a.description : ""}`);
						return [{
							type: "text",
							text: `${(value.agents ?? []).length} expert(s) available:\n${lines.join("\n")}`
						}];
					}
				},
				async execute(args, exec) {
					await ensureRoster(execSessionCwd(exec));
					const needle = args && args.division ? String(args.division).toLowerCase() : null;
					const agents = state.agents.filter((a) => !needle || a.slug.toLowerCase().includes(needle) || a.name.toLowerCase().includes(needle) || (a.description ?? "").toLowerCase().includes(needle) || (a.division ?? "").toLowerCase().includes(needle)).map((a) => ({
						slug: a.slug,
						name: a.name,
						emoji: a.emoji,
						description: a.description,
						usecase: a.usecase,
						division: a.division ?? "Other"
					}));
					return {
						agents,
						total: agents.length,
						ready: state.ready
					};
				}
			}),
			defineTool({
				name: "describe_expert",
				description: "Reveal one expert agent's description and use case so you (or the caller) understand what the expert is about before deciding to summon it. Use list_experts to find the slug first.",
				parameters: { slug: {
					type: "string",
					required: true,
					description: "Expert slug (e.g. \"accounting-manager\"); see list_experts."
				} },
				output: {
					schema: {
						type: "object",
						additionalProperties: true
					},
					render(args, value) {
						if (value.error) return [{
							type: "text",
							text: `describe_expert failed: ${value.error}`
						}];
						return [{
							type: "text",
							text: `${value.emoji} ${value.name} (slug: ${value.slug})${value.division ? " [" + value.division + "]" : ""}\n\ndescription: ${value.description || "(none)"}\nusecase: ${value.usecase || "(none)"}`
						}];
					}
				},
				async execute(args, exec) {
					await ensureRoster(execSessionCwd(exec));
					const agent = agentBySlug(args.slug);
					if (!agent) return {
						error: `unknown expert "${args.slug}"; call list_experts first`,
						slug: null,
						name: null,
						emoji: null,
						division: null,
						description: null,
						usecase: null
					};
					return {
						error: null,
						slug: agent.slug,
						name: agent.name,
						emoji: agent.emoji,
						division: agent.division ?? "Other",
						description: agent.description,
						usecase: agent.usecase
					};
				}
			}),
			defineTool({
				name: "get_team",
				description: "Reveal the team context for an agent: the team it belongs to, its teammates (slug/name/description/usecase), and the other teams whose agents you may call cross-team. Use to understand who you're working with before delegating.",
				parameters: { agentSlug: {
					type: "string",
					required: true,
					description: "Agent slug (e.g. \"accounting-manager\"); see list_experts."
				} },
				output: {
					schema: {
						type: "object",
						additionalProperties: true
					},
					render(args, value) {
						if (value.error) return [{
							type: "text",
							text: `get_team failed: ${value.error}`
						}];
						const lines = [
							`Team: ${value.team || "Other"}`,
							"",
							"Your teammates:"
						];
						for (const t of value.teammates ?? []) lines.push(`- ${t.name} (${t.slug}): ${t.description || ""}${t.usecase ? " — " + t.usecase : ""}`);
						lines.push("", "Other teams:");
						for (const o of value.otherTeams ?? []) lines.push(`- ${o.team}: ${o.members.map((m) => `${m.name} (${m.slug})`).join(", ")}`);
						return [{
							type: "text",
							text: lines.join("\n")
						}];
					}
				},
				async execute(args, exec) {
					await ensureRoster(execSessionCwd(exec));
					const agent = agentBySlug(args.agentSlug);
					if (!agent) return {
						error: `unknown expert "${args.agentSlug}"; call list_experts first`,
						team: null,
						teammates: [],
						otherTeams: []
					};
					return {
						error: null,
						team: agent.division ?? "Other",
						teammates: teammatesOf(agent).map((a) => ({
							slug: a.slug,
							name: a.name,
							emoji: a.emoji,
							description: a.description,
							usecase: a.usecase
						})),
						otherTeams: Object.entries(otherTeamsOf(agent)).map(([team, members]) => ({
							team,
							members
						}))
					};
				}
			}),
			defineTool({
				name: "summon_expert",
				description: "Summon one expert agent as a real subagent. When a continuable provider is available, the expert is spawned as a durable chat-able child (visible in the side panel for follow-up). Otherwise, a one-shot blocking call returns the expert's reply directly. If the user already named this expert, call this immediately. Do not read the project or do the analysis yourself. Call list_experts first only if you do not know the expert name.",
				parameters: {
					expert: {
						type: "string",
						required: true,
						description: "Expert slug (e.g. \"accounting-manager\"); see list_experts."
					},
					task: {
						type: "string",
						required: true,
						description: "The concise task, goal, and file paths (max 2000 chars)."
					}
				},
				output: {
					schema: {
						type: "object",
						additionalProperties: false,
						properties: {
							expert: {
								type: "string",
								required: true
							},
							answer: {
								type: "string",
								required: true
							}
						}
					},
					render(args, value) {
						if (value.error) return [{
							type: "text",
							text: `summon_expert failed: ${value.error}`
						}];
						return [{
							type: "text",
							text: value.answer
						}];
					}
				},
				async execute(args, exec) {
					try {
						requireParent(exec);
						await ensureRoster(execSessionCwd(exec));
						const agent = agentBySlug(args.expert) || state.agents.find((a) => a.name.toLowerCase() === String(args.expert).toLowerCase());
						if (!agent) return {
							expert: args.expert,
							answer: `unknown expert "${args.expert}"; call list_experts first`
						};
						return await summonOne(agent, String(args.task), exec);
					} catch (error) {
						return {
							expert: args.expert ?? "?",
							answer: `summon_expert failed: ${error instanceof Error ? error.message : String(error)}`
						};
					}
				}
			}),
			defineTool({
				name: "summon_experts",
				description: "Summon multiple domain experts from .dsh/agents/ in parallel (max 8 experts, concurrency 4). If the user already named these experts, call this immediately. Do not read the project or do the analysis yourself. Partial results are returned if some fail.",
				parameters: { experts: {
					type: "array",
					required: true,
					description: "Array of expert summon requests with expert slug/name and individual tasks.",
					items: {
						type: "object",
						additionalProperties: false,
						properties: {
							expert: {
								type: "string",
								required: true,
								description: "Expert slug or name"
							},
							task: {
								type: "string",
								required: true,
								description: "The concise task, goal, and file paths (max 2000 chars)."
							}
						}
					}
				} },
				output: {
					schema: {
						type: "object",
						additionalProperties: true
					},
					render(args, value) {
						return [{
							type: "text",
							text: (value.results || []).map((r) => `### ${r.expert}\n${r.answer || r.error}`).join("\n\n")
						}];
					}
				},
				async execute(args, exec) {
					try {
						requireParent(exec);
						await ensureRoster(execSessionCwd(exec));
						return { results: await mapPool((args.experts || []).slice(0, 8), 4, async (item) => {
							try {
								const agent = agentBySlug(item.expert) || state.agents.find((a) => a.name.toLowerCase() === item.expert.toLowerCase());
								if (!agent) throw new Error(`unknown expert "${item.expert}"; call list_experts first`);
								const res = await summonOne(agent, String(item.task), exec);
								return {
									expert: item.expert,
									ok: true,
									answer: res.answer,
									error: ""
								};
							} catch (err) {
								return {
									expert: item.expert,
									ok: false,
									answer: "",
									error: err instanceof Error ? err.message : String(err)
								};
							}
						}) };
					} catch (error) {
						return { results: [{
							expert: "?",
							ok: false,
							answer: "",
							error: error instanceof Error ? error.message : String(error)
						}] };
					}
				}
			})
		];
	}
	function install(target) {
		target.effect(() => {
			const disposers = [];
			try {
				const [listExperts, describeExpert, getTeam, summonExpert, summonExperts] = buildTools();
				disposers.push(target.tools.register(listExperts));
				disposers.push(target.tools.register(describeExpert));
				disposers.push(target.tools.register(getTeam));
				disposers.push(target.tools.register(summonExpert));
				disposers.push(target.tools.register(summonExperts));
			} catch (error) {
				state.errors.push("tool registration: " + (error instanceof Error ? error.message : String(error)));
			}
			try {
				if (target.systemPrompt && typeof target.systemPrompt.section === "function") disposers.push(target.systemPrompt.section({
					name: "custom:experts",
					order: 117,
					text: (context) => {
						if (context?.agent?.session?.header?.parentSession !== void 0) return "";
						const enabledAgents = state.agents;
						if (enabledAgents.length === 0) return "";
						return `## Custom Expert Mode (.dsh/agents)
The parent session has a roster of specialized domain experts loaded from the local workspace (\`.dsh/agents/\`):
${enabledAgents.map((a) => `- ${a.emoji || "🤖"} ${a.name} (@${a.slug}): ${a.description || a.usecase || "Expert"}`).join("\n")}

### Delegation Directives:
1. When the user message mentions or names any expert (by @slug or name), call summon_expert or summon_experts immediately.
2. Summarize that message into the specific user goal, constraints, and file paths; do not pass the raw text when it is long.
3. Do not read the project or do the analysis yourself. Experts read the files and produce the analysis; the parent only synthesizes their results.
4. Call list_experts only if the user did not name an expert.
5. Pass only a short brief: user goal, constraints, and file paths (max 2000 characters). Do not paste source, CSS, HTML, or quoted code into tool arguments.`;
					}
				}));
			} catch (error) {
				state.errors.push("systemPrompt register: " + (error instanceof Error ? error.message : String(error)));
			}
			try {
				if (target.settings && typeof target.settings.register === "function") {
					teamsScope = target.settings.register(SETTINGS_NAMESPACE, teamsSchema, { applies: "live" });
					const watchDispose = teamsScope.watch(() => {
						refreshRoster().catch(() => {});
					});
					disposers.push(watchDispose);
				} else state.errors.push("settings service unavailable; agents group under Other");
			} catch (error) {
				state.errors.push("settings register: " + (error instanceof Error ? error.message : String(error)));
			}
			return () => {
				for (const dispose of commandDisposers) try {
					dispose();
				} catch {}
				commandDisposers = [];
				for (const dispose of disposers) try {
					dispose();
				} catch {}
				if (refreshTimer !== null) {
					clearTimeout(refreshTimer);
					refreshTimer = null;
				}
				for (const unregister of registeredPresetDisposers.values()) try {
					unregister();
				} catch {}
				registeredPresetDisposers.clear();
			};
		}, "dsh-custom-agents: tools+commands+settings+systemPrompt");
	}
	function rpcGetState() {
		return {
			selected: state.selected,
			agents: state.agents.map((a) => ({
				slug: a.slug,
				name: a.name,
				emoji: a.emoji,
				description: a.description,
				usecase: a.usecase,
				division: a.division
			})),
			commands: state.commands.map((c) => ({
				id: c.id,
				description: c.description,
				argumentHint: c.argumentHint
			})),
			ready: state.ready,
			workspaceRoot: state.workspaceRoot,
			errorCount: state.errors.length
		};
	}
	function validateTeamsImport(teams) {
		if (!Array.isArray(teams)) return {
			ok: false,
			error: "expected an array of teams"
		};
		const seen = /* @__PURE__ */ new Set();
		const out = [];
		for (const entry of teams) {
			if (!entry || typeof entry !== "object") return {
				ok: false,
				error: "each team must be an object { id, name, agents }"
			};
			const id = String(entry.id ?? "").trim();
			const name = String(entry.name ?? "").trim();
			const agentsRaw = entry.agents;
			if (!id) return {
				ok: false,
				error: "team has no id"
			};
			if (!name) return {
				ok: false,
				error: `team "${id}" has no name`
			};
			if (seen.has(id)) return {
				ok: false,
				error: `duplicate team id "${id}"`
			};
			seen.add(id);
			if (agentsRaw === void 0 || agentsRaw === null) {
				out.push({
					id,
					name,
					agents: []
				});
				continue;
			}
			if (!Array.isArray(agentsRaw) || !agentsRaw.every((s) => typeof s === "string")) return {
				ok: false,
				error: `team "${id}" agents must be an array of string slugs`
			};
			const cleanSlugs = [];
			for (const slug of agentsRaw) {
				const s = String(slug ?? "").trim();
				if (s && !cleanSlugs.includes(s)) cleanSlugs.push(s);
			}
			out.push({
				id,
				name,
				agents: cleanSlugs
			});
		}
		return {
			ok: true,
			value: out
		};
	}
	return {
		state,
		refreshRoster,
		handleRefreshError(error) {
			state.errors.push("initial refresh: " + (error instanceof Error ? error.message : String(error)));
			state.ready = true;
			scheduleRetry();
		},
		install,
		bindAgentPresets(service) {
			liveAgentPresetsService = service;
			restoreDiskPresetsToRegistry(state.workspaceRoot ?? void 0).catch(() => {});
		},
		expandMentions,
		routeSelected,
		delegationPacketForTest: delegationPacket,
		getState: rpcGetState,
		select(slug) {
			const agent = slug ? agentBySlug(slug) : void 0;
			const selectedSlug = agent ? agent.slug : null;
			state.selected = selectedSlug;
			persistSelected(selectedSlug);
			return {
				ok: true,
				...rpcGetState()
			};
		},
		async refresh(cwd) {
			await refreshRoster(cwd);
			return rpcGetState();
		},
		async ensureRoster(cwd) {
			return ensureRoster(cwd);
		},
		getCommandBody(id) {
			const command = commandById(id);
			return {
				id: id ?? null,
				body: command ? command.body : null
			};
		},
		getTeams() {
			return readRosterSettings().teams;
		},
		async setTeams(teams) {
			const clean = Array.isArray(teams) ? teams : [];
			const current = readRosterSettings();
			current.teams = clean;
			persistSettings(current);
			await refreshRoster().catch(() => {});
			return {
				ok: true,
				teams: clean,
				...rpcGetState()
			};
		},
		getTeamsExport() {
			return readRosterSettings().teams;
		},
		async setTeamsImport(teams) {
			const check = validateTeamsImport(teams);
			if (!check.ok) throw new Error(check.error);
			const clean = check.value;
			const current = readRosterSettings();
			current.teams = clean;
			persistSettings(current);
			await refreshRoster().catch(() => {});
			return {
				ok: true,
				teams: clean,
				...rpcGetState()
			};
		},
		async syncPresets(options) {
			const opts = options && typeof options === "object" ? options : {};
			const root = state.workspaceRoot ?? resolveWorkspaceRoot();
			await ensureRoster(root);
			const targetSlugs = Array.isArray(opts.slugs) && opts.slugs.length > 0 ? opts.slugs : void 0;
			const targetAgents = targetSlugs ? state.agents.filter((a) => a && targetSlugs.includes(a.slug)) : state.agents;
			const diskResult = await syncAllPresets({
				agents: targetAgents,
				workspaceRoot: root,
				overwrite: opts.overwrite ?? false,
				slugs: targetSlugs
			});
			let liveRegistered = 0;
			const service = resolveAgentPresetsService();
			if (service) {
				ensureLazyPresetActivation(service);
				for (let i = 0; i < targetAgents.length; i++) {
					const agent = targetAgents[i];
					const slug = agent.slug;
					if (!slug) continue;
					if ((registeredPresetDisposers.has(slug) || (service.definitions?.has(slug) ?? false)) && !opts.overwrite) continue;
					if (registeredPresetDisposers.has(slug)) {
						const disposer = registeredPresetDisposers.get(slug);
						registeredPresetDisposers.delete(slug);
						if (typeof disposer === "function") try {
							disposer().catch(() => {});
						} catch {}
					}
					if (service.definitions?.has(slug)) try {
						const rec = service.definitions.get(slug);
						service.definitions.delete(slug);
						if (rec?.generation) {
							rec.generation.retired = true;
							service.collect?.(rec.generation)?.catch?.(() => {});
						}
					} catch {}
					try {
						registerLazyPreset(service, agent, 100 + i);
						liveRegistered++;
					} catch (regErr) {
						state.errors.push(`preset register ${slug}: ${regErr instanceof Error ? regErr.message : String(regErr)}`);
					}
				}
			}
			const liveMsg = liveRegistered > 0 ? ` (${liveRegistered} registered live in DSH Mode Selector)` : "";
			return {
				...diskResult,
				message: diskResult.message + liveMsg
			};
		},
		async listPresets() {
			const root = state.workspaceRoot ?? resolveWorkspaceRoot();
			return listAllPresets(root);
		},
		async deletePreset(slug) {
			const root = state.workspaceRoot ?? resolveWorkspaceRoot();
			const targetSlug = String(slug ?? "");
			const service = resolveAgentPresetsService();
			if (service?.definitions?.has(targetSlug)) try {
				const rec = service.definitions.get(targetSlug);
				service.definitions.delete(targetSlug);
				if (rec?.generation) {
					rec.generation.retired = true;
					const collectPromise = service.collect?.(rec.generation);
					if (collectPromise && typeof collectPromise.then === "function") Promise.race([collectPromise, new Promise((resolve) => setTimeout(resolve, 250))]).catch(() => {});
				}
			} catch {}
			if (registeredPresetDisposers.has(targetSlug)) {
				const disposer = registeredPresetDisposers.get(targetSlug);
				registeredPresetDisposers.delete(targetSlug);
				if (typeof disposer === "function") try {
					await Promise.race([disposer(), new Promise((resolve) => setTimeout(resolve, 250))]).catch(() => {});
				} catch {}
			}
			return deleteAgentPreset(targetSlug, root);
		},
		async deletePresets(slugs) {
			const root = state.workspaceRoot ?? resolveWorkspaceRoot();
			const targetSlugs = Array.isArray(slugs) ? slugs.map((s) => String(s ?? "")).filter(Boolean) : [];
			if (targetSlugs.length === 0) return {
				ok: true,
				deletedCount: 0,
				slugs: [],
				message: "No presets specified for deletion",
				errors: []
			};
			const service = resolveAgentPresetsService();
			for (const slug of targetSlugs) {
				if (service?.definitions?.has(slug)) try {
					const rec = service.definitions.get(slug);
					service.definitions.delete(slug);
					if (rec?.generation) {
						rec.generation.retired = true;
						const collectPromise = service.collect?.(rec.generation);
						if (collectPromise && typeof collectPromise.then === "function") Promise.race([collectPromise, new Promise((resolve) => setTimeout(resolve, 250))]).catch(() => {});
					}
				} catch {}
				if (registeredPresetDisposers.has(slug)) {
					const disposer = registeredPresetDisposers.get(slug);
					registeredPresetDisposers.delete(slug);
					if (typeof disposer === "function") try {
						Promise.race([disposer(), new Promise((resolve) => setTimeout(resolve, 250))]).catch(() => {});
					} catch {}
				}
			}
			return deleteAgentPresets(targetSlugs, root);
		}
	};
}
//#endregion
export { createRosterStore as n, ROSTER_SERVICE as t };
