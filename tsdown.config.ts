import type { UserConfig } from 'tsdown'

/**
 * Dual build (agency-agents pattern): node half lib/index.js(+d.ts) from
 * src/index.ts + src/remote.ts, and browser half lib/client.js as CJS wrapped
 * in a window.__ModuleLoader__.load banner. Client externals hit the platform
 * frozen module table (react / cordis / slots / primitives / ...); everything
 * else is inlined.
 */

/** Platform frozen module table (matches harness packages/client/web/src/platform.ts). */
const PLATFORM_MODULES = [
  'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', '@deepseek-ai/cordis',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-web-react',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-attachment',
  '@deepseek-ai/dsh-client-schema-form',
] as const

const CLIENT_EXTERNALS: readonly string[] = PLATFORM_MODULES

const ID = 'dsh-custom-agents'

const node: UserConfig = {
  name: ID,
  entry: { index: 'src/index.ts', remote: 'src/remote.ts', presets: 'src/preset-generator.mjs' },
  outDir: 'lib',
  format: ['esm'],
  platform: 'node',
  dts: true,
  fixedExtension: false,
  clean: true,
}

const client: UserConfig = {
  name: `${ID}/client`,
  entry: { client: 'src/client/index.ts' },
  outDir: 'lib',
  format: 'cjs',
  platform: 'browser',
  dts: false,
  clean: false,
  deps: {
    neverBundle: [...CLIENT_EXTERNALS],
    alwaysBundle: (id: string) => !CLIENT_EXTERNALS.includes(id),
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env.MODE': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    'import.meta.env': JSON.stringify({ MODE: process.env.NODE_ENV ?? 'production' }),
  },
  outputOptions: {
    entryFileNames: 'client.js',
    banner: `window.__ModuleLoader__.load({ id: ${JSON.stringify(ID)}, factory: (require) => {`,
    footer: 'return module.exports; } });',
    intro: 'var module = { exports: {} }; var exports = module.exports;',
  },
}

export default [node, client]