import { existsSync, copyFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const __dirname = dirname(fileURLToPath(import.meta.url))
const require = createRequire(import.meta.url)

const prebuildDir = resolve(__dirname, `../node_modules/node-pty/prebuilds/${process.platform}-${process.arch}`)
const releaseDir = resolve(__dirname, '../node_modules/node-pty/build/Release')

if (existsSync(prebuildDir)) {
  mkdirSync(releaseDir, { recursive: true })
  for (const file of ['conpty.node', 'conpty_console_list.node', 'pty.node', 'winpty-agent.exe', 'winpty.dll']) {
    const src = resolve(prebuildDir, file)
    const dest = resolve(releaseDir, file)
    if (existsSync(src) && !existsSync(dest)) {
      copyFileSync(src, dest)
    }
  }
}

const pty = require('node-pty')
if (typeof pty.spawn !== 'function') {
  throw new Error('node-pty failed verification: spawn is not a function')
}
console.log(`Verified node-pty (${process.platform}-${process.arch}) native ConPTY module successfully.`)
