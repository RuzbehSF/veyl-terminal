import { existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import type { ShellProfile, SshServer } from '@shared/types'
import { isValidExecutableString } from '../security/validator'

function findOnPath(binaryName: string): string | null {
  if (!isValidExecutableString(binaryName)) {
    return null
  }
  if (existsSync(binaryName)) {
    return binaryName
  }
  try {
    const output = execFileSync('where.exe', [binaryName], {
      encoding: 'utf-8',
      timeout: 1500,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    })
    const firstLine = output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0 && existsSync(line))
    return firstLine ?? null
  } catch {
    return null
  }
}

function detectPwsh(): string | null {
  const fromPath = findOnPath('pwsh.exe')
  if (fromPath) return fromPath

  const candidates = [
    join(process.env.ProgramFiles ?? 'C:\\Program Files', 'PowerShell', '7', 'pwsh.exe'),
    join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'PowerShell', '7', 'pwsh.exe')
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

function detectWindowsPowerShell(): string | null {
  const systemRoot = process.env.SystemRoot ?? 'C:\\Windows'
  const standardPath = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  if (existsSync(standardPath)) {
    return standardPath
  }
  return findOnPath('powershell.exe')
}

function detectCmd(): string | null {
  if (process.env.ComSpec && existsSync(process.env.ComSpec)) {
    return process.env.ComSpec
  }
  const systemRoot = process.env.SystemRoot ?? 'C:\\Windows'
  const standardPath = join(systemRoot, 'System32', 'cmd.exe')
  if (existsSync(standardPath)) {
    return standardPath
  }
  return findOnPath('cmd.exe')
}

function detectWsl(): string | null {
  const systemRoot = process.env.SystemRoot ?? 'C:\\Windows'
  const wslPath = join(systemRoot, 'System32', 'wsl.exe')
  const resolved = existsSync(wslPath) ? wslPath : findOnPath('wsl.exe')
  if (!resolved) {
    return null
  }

  try {
    // Verify WSL actually has an installed distro that can be launched
    const raw = execFileSync(resolved, ['--list', '--quiet'], {
      timeout: 1500,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore']
    })
    // wsl --list outputs UTF-16LE on Windows; strip null bytes and check for non-empty distro name
    const cleaned = raw.toString('utf8').replace(/\0/g, '').trim()
    if (!cleaned || cleaned.length === 0) {
      return null
    }
    return resolved
  } catch {
    return null
  }
}

function detectGitBash(): string | null {
  const candidates = [
    join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Git', 'bin', 'bash.exe'),
    join(process.env.LocalAppData ?? '', 'Programs', 'Git', 'bin', 'bash.exe')
  ]
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) {
      return candidate
    }
  }
  return null
}

let cachedBuiltInProfiles: ShellProfile[] | null = null

export function discoverBuiltInProfiles(forceRefresh = false): ShellProfile[] {
  if (cachedBuiltInProfiles && !forceRefresh) {
    return cachedBuiltInProfiles
  }

  const pwshExe = detectPwsh()
  const winPsExe = detectWindowsPowerShell()
  const cmdExe = detectCmd()
  const wslExe = detectWsl()
  const gitBashExe = detectGitBash()

  const profiles: ShellProfile[] = [
    {
      id: 'pwsh',
      name: 'PowerShell 7',
      kind: 'pwsh',
      executable: pwshExe ?? 'pwsh.exe',
      args: ['-NoLogo'],
      icon: 'pwsh',
      available: Boolean(pwshExe),
      isBuiltIn: true
    },
    {
      id: 'powershell',
      name: 'Windows PowerShell',
      kind: 'powershell',
      executable: winPsExe ?? 'powershell.exe',
      args: ['-NoLogo'],
      icon: 'powershell',
      available: Boolean(winPsExe),
      isBuiltIn: true
    },
    {
      id: 'cmd',
      name: 'Command Prompt',
      kind: 'cmd',
      executable: cmdExe ?? 'cmd.exe',
      args: [],
      icon: 'cmd',
      available: Boolean(cmdExe),
      isBuiltIn: true
    }
  ]

  if (wslExe) {
    profiles.push({
      id: 'wsl',
      name: 'WSL',
      kind: 'wsl',
      executable: wslExe,
      args: [],
      icon: 'wsl',
      available: true,
      isBuiltIn: true
    })
  }

  if (gitBashExe) {
    profiles.push({
      id: 'gitbash',
      name: 'Git Bash',
      kind: 'gitbash',
      executable: gitBashExe,
      args: ['--login', '-i'],
      icon: 'gitbash',
      available: true,
      isBuiltIn: true
    })
  }

  cachedBuiltInProfiles = profiles
  return profiles
}

export function getAllProfiles(customProfiles: ShellProfile[] = [], sshServers: SshServer[] = []): ShellProfile[] {
  const builtIn = discoverBuiltInProfiles()
  const validatedCustom = customProfiles.map((profile) => {
    const resolved = findOnPath(profile.executable)
    return {
      ...profile,
      isBuiltIn: false,
      available: Boolean(resolved)
    }
  })
  const sshExecutable = findOnPath('ssh.exe')
  const sshProfiles: ShellProfile[] = sshServers.map((server) => ({
    id: server.id, name: server.name, kind: 'custom', executable: sshExecutable ?? 'ssh.exe',
    args: ['-p', String(server.port), ...(server.username ? ['-l', server.username] : []),
      ...(server.identityFile ? ['-i', server.identityFile] : []), server.host],
    icon: 'custom', available: Boolean(sshExecutable), isBuiltIn: true
  }))
  return [...builtIn, ...validatedCustom, ...sshProfiles]
}

export function resolvePreferredProfile(
  profiles: ShellProfile[],
  preferredId?: string
): ShellProfile {
  if (preferredId) {
    const exact = profiles.find((p) => p.id === preferredId && p.available)
    if (exact) {
      return exact
    }
  }

  // Prefer PowerShell 7 when available, fall back to Windows PowerShell, then CMD
  const priorityOrder = ['pwsh', 'powershell', 'cmd']
  for (const id of priorityOrder) {
    const match = profiles.find((p) => p.id === id && p.available)
    if (match) {
      return match
    }
  }

  const anyAvailable = profiles.find((p) => p.available)
  if (anyAvailable) {
    return anyAvailable
  }

  throw new Error('No available shell profile found on this system.')
}
