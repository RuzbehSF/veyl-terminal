import { existsSync, statSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { basename, resolve } from 'node:path'
import { promisify } from 'node:util'
import { app } from 'electron'

const execFileAsync = promisify(execFile)

const REGISTRY_KEYS = [
  'HKCU\\Software\\Classes\\Directory\\shell\\Veyl',
  'HKCU\\Software\\Classes\\Directory\\Background\\shell\\Veyl',
  'HKCU\\Software\\Classes\\Drive\\shell\\Veyl'
] as const

export function normalizeCandidateDirectory(rawPath: string): string | null {
  if (!rawPath || typeof rawPath !== 'string') {
    return null
  }

  let cleaned = rawPath.trim().replace(/^"+|"+$/g, '').trim()
  if (!cleaned || cleaned.startsWith('-')) {
    return null
  }

  // Handle Windows Explorer "%V" drive-root trailing quote quirk (e.g. "C:" -> "C:\")
  if (/^[A-Za-z]:$/.test(cleaned)) {
    cleaned = `${cleaned}\\`
  }

  try {
    const resolved = resolve(cleaned)
    if (existsSync(resolved) && statSync(resolved).isDirectory()) {
      return resolved
    }
  } catch {
    return null
  }

  return null
}

export function extractLaunchDirectory(argv: string[], appRootToIgnore?: string): string | null {
  if (!Array.isArray(argv) || argv.length === 0) {
    return null
  }

  // 1. Explicit --cwd "<path>" or --cwd="<path>" flag (used by Explorer Context Menu)
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg) continue

    if (arg === '--cwd' || arg === '-d') {
      const nextArg = argv[i + 1]
      if (nextArg) {
        const valid = normalizeCandidateDirectory(nextArg)
        if (valid) return valid
      }
    } else if (arg.startsWith('--cwd=')) {
      const val = arg.slice('--cwd='.length)
      const valid = normalizeCandidateDirectory(val)
      if (valid) return valid
    }
  }

  // 2. Positional directory argument (e.g., `Veyl.exe "D:\MyProject"`)
  const ignoredRoot = appRootToIgnore ? resolve(appRootToIgnore).toLowerCase() : null
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg || arg.startsWith('-') || arg === '.') continue

    const lower = arg.toLowerCase()
    if (
      lower.endsWith('.exe') ||
      lower.endsWith('.js') ||
      lower.endsWith('.mjs') ||
      lower.endsWith('.cjs') ||
      lower.endsWith('.asar') ||
      lower.endsWith('.ts')
    ) {
      continue
    }

    const valid = normalizeCandidateDirectory(arg)
    if (valid) {
      if (ignoredRoot && valid.toLowerCase() === ignoredRoot) {
        continue
      }
      return valid
    }
  }

  return null
}

export class ExplorerContextMenuService {
  private resolveExecutableAndIcon(): { command: string; iconPath: string } {
    if (app.isPackaged) {
      const exe = process.execPath
      return {
        command: `"${exe}" --cwd "%V"`,
        iconPath: `"${exe}",0`
      }
    }

    // In development mode, prefer the packaged release\win-unpacked\Veyl.exe if it exists
    const appPath = app.getAppPath()
    const unpackedExe = resolve(appPath, 'release', 'win-unpacked', 'Veyl.exe')
    const iconIco = resolve(appPath, 'resources', 'icons', 'icon.ico')

    if (existsSync(unpackedExe)) {
      return {
        command: `"${unpackedExe}" --cwd "%V"`,
        iconPath: `"${unpackedExe}",0`
      }
    }

    const mainEntry = resolve(appPath, 'out', 'main', 'index.js')
    return {
      command: `"${process.execPath}" "${mainEntry}" --cwd "%V"`,
      iconPath: existsSync(iconIco) ? `"${iconIco}"` : `"${process.execPath}",0`
    }
  }

  public async isRegistered(): Promise<boolean> {
    if (process.platform !== 'win32') {
      return false
    }
    try {
      await execFileAsync('reg.exe', ['query', REGISTRY_KEYS[0]], {
        timeout: 3000,
        windowsHide: true
      })
      return true
    } catch {
      return false
    }
  }

  public async register(): Promise<boolean> {
    if (process.platform !== 'win32') {
      return false
    }

    const { command, iconPath } = this.resolveExecutableAndIcon()
    const menuLabel = 'Open in Veyl Terminal'

    try {
      for (const baseKey of REGISTRY_KEYS) {
        await execFileAsync(
          'reg.exe',
          ['add', baseKey, '/ve', '/t', 'REG_SZ', '/d', menuLabel, '/f'],
          { timeout: 4000, windowsHide: true }
        )
        await execFileAsync(
          'reg.exe',
          ['add', baseKey, '/v', 'Icon', '/t', 'REG_SZ', '/d', iconPath, '/f'],
          { timeout: 4000, windowsHide: true }
        )
        await execFileAsync(
          'reg.exe',
          ['add', `${baseKey}\\command`, '/ve', '/t', 'REG_SZ', '/d', command, '/f'],
          { timeout: 4000, windowsHide: true }
        )
      }
      return true
    } catch {
      return false
    }
  }

  public async unregister(): Promise<boolean> {
    if (process.platform !== 'win32') {
      return false
    }

    try {
      for (const baseKey of REGISTRY_KEYS) {
        await execFileAsync('reg.exe', ['delete', baseKey, '/f'], {
          timeout: 4000,
          windowsHide: true
        }).catch(() => {
          // Ignore if key was already absent
        })
      }
      return true
    } catch {
      return false
    }
  }

  public static formatTabTitleForDirectory(cwd: string): string {
    const folderName = basename(cwd)
    return folderName && folderName.length > 0 ? folderName : cwd
  }
}
