import { n as createRosterStore, t as ROSTER_SERVICE } from "./roster-store-BGxSL_Yc.js";
//#region src/index.ts
const name = "dsh-custom-agents";
const inject = [
	"fs",
	"subagents",
	"commands",
	"tools",
	"settings",
	"systemPrompt"
];
function apply(rawCtx) {
	const ctx = rawCtx;
	const store = createRosterStore(ctx);
	ctx.reflect.provide(ROSTER_SERVICE, store);
	store.install(ctx);
	try {
		const initialPresets = typeof ctx.reflect?.get === "function" ? ctx.reflect.get("agentPresets") : void 0;
		if (initialPresets) store.bindAgentPresets(initialPresets);
	} catch {}
	if (typeof ctx.inject === "function") ctx.inject(["agentPresets"], (scoped) => {
		try {
			if (scoped?.agentPresets) store.bindAgentPresets(scoped.agentPresets);
		} catch {}
	});
	store.refreshRoster().catch((error) => store.handleRefreshError(error));
}
//#endregion
export { apply, inject, name };
