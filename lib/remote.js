import { t as ROSTER_SERVICE } from "./roster-store-BGxSL_Yc.js";
import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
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
const RPC_METHODS = [
	"getState",
	"select",
	"refresh",
	"getCommandBody",
	"getTeams",
	"setTeams",
	"getTeamsExport",
	"setTeamsImport",
	"syncPresets",
	"listPresets",
	"deletePreset",
	"deletePresets"
];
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
/**
* Eager host registration — the gateway prefers the typert registry over its
* SRC-marker scan, whose cache can miss late-constructed external services.
*/
const TYPERT = {
	package: "dsh-custom-agents",
	face: "host",
	schemas: [],
	model: {
		services: [],
		events: [],
		objects: []
	},
	invocations: [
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
//#region src/remote.ts
const REMOTE_METHODS_DESCRIPTOR = "@deepseek-ai/dsh-typert-protocol/remote-methods";
var AgentRosterRemote = class extends TypertRemoteService {
	constructor(ctx) {
		super(ctx, "agentRoster");
		this.registerEagerDescriptors(ctx);
	}
	registerEagerDescriptors(ctx) {
		try {
			const typert = ctx.reflect.get("typert", false);
			if (typert && typeof typert.register === "function") typert.register(TYPERT);
		} catch {}
	}
	store() {
		const store = this.ctx.get(ROSTER_SERVICE);
		if (store === void 0 || store === null) throw new Error("dsh-custom-agents: roster store is not mounted yet (plugin service has not applied)");
		return store;
	}
	async getState(cwd) {
		await this.store().ensureRoster(cwd);
		return this.store().getState();
	}
	async select(slug) {
		return this.store().select(slug ?? null);
	}
	async refresh(cwd) {
		await this.store().ensureRoster(cwd);
		return this.store().getState();
	}
	async getCommandBody(id) {
		return this.store().getCommandBody(String(id));
	}
	async getTeams() {
		return this.store().getTeams();
	}
	async setTeams(teams) {
		return this.store().setTeams(teams);
	}
	async getTeamsExport() {
		return this.store().getTeamsExport();
	}
	async setTeamsImport(teams) {
		return this.store().setTeamsImport(teams);
	}
	async syncPresets(options) {
		return this.store().syncPresets(options);
	}
	async listPresets() {
		return this.store().listPresets();
	}
	async deletePreset(slug) {
		return this.store().deletePreset(slug);
	}
	async deletePresets(slugs) {
		return this.store().deletePresets(slugs);
	}
};
{
	const proto = AgentRosterRemote.prototype;
	Object.defineProperty(proto, REMOTE_METHODS_DESCRIPTOR, {
		configurable: true,
		value: Object.freeze({
			version: 1,
			methods: Object.freeze(RPC_METHODS.map((method) => Object.freeze({
				method,
				invocation: Object.freeze({ kind: "direct" })
			})))
		})
	});
}
//#endregion
export { AgentRosterRemote as default };
