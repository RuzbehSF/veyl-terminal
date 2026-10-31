import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import pngToIco from 'png-to-ico'

const __dirname = dirname(fileURLToPath(import.meta.url))
const iconsDir = resolve(__dirname, '../resources/icons')
mkdirSync(iconsDir, { recursive: true })

const svgPath = resolve(iconsDir, 'icon.svg')
const svgData = readFileSync(svgPath, 'utf-8')

const sizes = [16, 32, 48, 64, 128, 256]
const pngBuffers = []

for (const size of sizes) {
  const resvg = new Resvg(svgData, {
    fitTo: {
      mode: 'width',
      value: size
    }
  })
  const pngData = resvg.render()
  const pngBuffer = pngData.asPng()
  pngBuffers.push(pngBuffer)
  writeFileSync(resolve(iconsDir, `icon-${size}.png`), pngBuffer)
  if (size === 256) {
    writeFileSync(resolve(iconsDir, 'icon.png'), pngBuffer)
    writeFileSync(resolve(__dirname, '../resources/icon.png'), pngBuffer)
  }
}

const icoBuffer = await pngToIco(pngBuffers)
writeFileSync(resolve(iconsDir, 'icon.ico'), icoBuffer)
writeFileSync(resolve(__dirname, '../resources/icon.ico'), icoBuffer)

console.log('Generated Veyl icons (16px, 32px, 48px, 64px, 128px, 256px PNG + Windows ICO).')
