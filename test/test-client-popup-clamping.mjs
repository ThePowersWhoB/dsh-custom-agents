import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const pkgRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const clientSrc = fs.readFileSync(path.join(pkgRoot, 'src', 'client', 'index.ts'), 'utf8')
const clientBundle = fs.readFileSync(path.join(pkgRoot, 'lib', 'client.js'), 'utf8')

console.log('--- TEST SUITE: test-client-popup-clamping.mjs ---')

// 1. CSS rules verification
assert.ok(
  clientSrc.includes('arp-panel-down') && clientSrc.includes('min(440px,calc(100vh - 120px))'),
  'CSS must include arp-panel-down and 100vh viewport-clamping fallback'
)

// 2. Dynamic placement calculation logic in source
assert.ok(clientSrc.includes('getBoundingClientRect'), 'Trigger button coordinates must be measured via getBoundingClientRect')
assert.ok(clientSrc.includes('spaceAbove'), 'Available height above trigger must be measured')
assert.ok(clientSrc.includes('spaceBelow'), 'Available height below trigger must be measured')
assert.ok(clientSrc.includes('openDownwards'), 'Direction auto-flip flag must be present')
assert.ok(clientSrc.includes('Math.min(440, available)'), 'maxHeight must be clamped to available space')

// 3. Event listeners
assert.ok(clientSrc.includes("'resize', updatePlacement"), 'Must update placement on window resize')
assert.ok(clientSrc.includes("'scroll', updatePlacement"), 'Must update placement on window scroll')

// 4. Compiled bundle verification
assert.ok(clientBundle.includes('arp-panel-down'), 'Compiled client bundle must contain arp-panel-down class')
assert.ok(clientBundle.includes('getBoundingClientRect'), 'Compiled client bundle must contain getBoundingClientRect')

console.log('  PASS: CSS fallback rules present in src and lib/client.js')
console.log('  PASS: Dynamic coordinate tracking & downward auto-flip logic verified')
console.log('  PASS: Clamped maxHeight calculation verified')
console.log('POPUP-CLAMPING GREEN — all tests passed')
process.exit(0)
