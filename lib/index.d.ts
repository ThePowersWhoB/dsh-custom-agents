//#region src/index.d.ts
declare const name = "dsh-custom-agents";
declare const inject: string[];
declare function apply(rawCtx: unknown): void;
//#endregion
export { apply, inject, name };