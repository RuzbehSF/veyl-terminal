import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, afterEach } from 'vitest'
import {
  DEFAULT_SETTINGS,
  ExternalUrlInputSchema,
  PtyResizeInputSchema,
  PtySpawnInputSchema,
  migrateAndValidateSettings
} from '@shared/schemas/settings.schema'
import { SettingsStore } from '../../src/main/settings/SettingsStore'
import { isSafeExternalUrl, isValidExecutableString } from '../../src/main/security/validator'
import { extractLaunchDirectory } from '../../src/main/services/ExplorerContextMenuService'

describe('Settings Validation, Migration, and Persistence', () => {
  const tempDirs: string[] = []

  afterEach(() => {
    for (const dir of tempDirs) {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        // ignore cleanup error
      }
    }
    tempDirs.length = 0
  })

  it('returns default settings when input is null or invalid', () => {
    const res1 = migrateAndValidateSettings(null)
    const res2 = migrateAndValidateSettings('invalid-string')
    expect(res1.theme).toBe('veyl-dark')
    expect(res1.fontSize).toBe(14)
    expect(res2.defaultProfileId).toBe('pwsh')
  })

  it('migrates legacy v0 configuration fields to v1 schema', () => {
    const legacyConfig = {
      version: 0,
      themeName: 'tokyo',
      defaultShell: 'cmd',
      fontSize: 18
    }
    const migrated = migrateAndValidateSettings(legacyConfig)
    expect(migrated.version).toBe(1)
    expect(migrated.theme).toBe('tokyo')
    expect(migrated.defaultProfileId).toBe('cmd')
    expect(migrated.fontSize).toBe(18)
  })

  it('recovers valid fields when a single field in settings is corrupted', () => {
    const partiallyCorrupt = {
      ...DEFAULT_SETTINGS,
      theme: 'midnight',
      fontSize: 9999, // Out of range [10, 32]
      cursorStyle: 'underline'
    }
    const recovered = migrateAndValidateSettings(partiallyCorrupt)
    expect(recovered.theme).toBe('midnight')
    expect(recovered.cursorStyle).toBe('underline')
    expect(recovered.fontSize).toBe(DEFAULT_SETTINGS.fontSize)
  })

  it('persists and reloads settings and session layouts atomically on disk', () => {
    const dir = mkdtempSync(join(tmpdir(), 'veyl-settings-test-'))
    tempDirs.push(dir)

    const store = new SettingsStore(dir)
    const initial = store.load()
    expect(initial.theme).toBe('veyl-dark')

    store.save({ ...initial, theme: 'aurora', fontSize: 16 })

    const reloadedStore = new SettingsStore(dir)
    const reloaded = reloadedStore.load()
    expect(reloaded.theme).toBe('aurora')
    expect(reloaded.fontSize).toBe(16)
  })

  it('recovers gracefully when the JSON file on disk is malformed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'veyl-corrupt-test-'))
    tempDirs.push(dir)

    writeFileSync(join(dir, 'veyl-settings.v1.json'), '{ malformed json !!!', 'utf-8')

    const store = new SettingsStore(dir)
    const recovered = store.load()
    expect(recovered.theme).toBe('veyl-dark')
    expect(recovered.version).toBe(1)
  })

  it('validates IPC boundary inputs and blocks unsafe external URLs or executables', () => {
    expect(
      PtySpawnInputSchema.safeParse({ profileId: 'pwsh', cols: 100, rows: 30 }).success
    ).toBe(true)
    expect(
      PtySpawnInputSchema.safeParse({ profileId: '', cols: -5, rows: 0 }).success
    ).toBe(false)
    expect(
      PtyResizeInputSchema.safeParse({ sessionId: 'pty-1', cols: 120, rows: 40 }).success
    ).toBe(true)
    expect(ExternalUrlInputSchema.safeParse({ url: 'https://github.com' }).success).toBe(true)

    expect(isSafeExternalUrl('https://github.com/veyl')).toBe(true)
    expect(isSafeExternalUrl('http://localhost:3000')).toBe(true)
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeExternalUrl('file:///C:/Windows/System32/cmd.exe')).toBe(false)
    expect(isSafeExternalUrl('ms-msdt:/id PCWDiagnostic')).toBe(false)

    expect(isValidExecutableString('pwsh.exe')).toBe(true)
    expect(isValidExecutableString('C:\\Program Files\\PowerShell\\7\\pwsh.exe')).toBe(true)
    expect(isValidExecutableString('cmd.exe; rm -rf /')).toBe(false)
    expect(isValidExecutableString('pwsh.exe | calc.exe')).toBe(false)
  })

  it('extracts target folder paths from Windows Explorer right-click CLI arguments', () => {
    const dir = mkdtempSync(join(tmpdir(), 'veyl-explorer-cwd-'))
    tempDirs.push(dir)

    // --cwd "<folder>"
    expect(extractLaunchDirectory(['Veyl.exe', '--cwd', dir])).toBe(dir)
    // --cwd="<folder>"
    expect(extractLaunchDirectory(['Veyl.exe', `--cwd=${dir}`])).toBe(dir)
    // Positional folder argument
    expect(extractLaunchDirectory(['Veyl.exe', dir])).toBe(dir)
    // Non-existent folder returns null
    expect(
      extractLaunchDirectory(['Veyl.exe', '--cwd', 'C:\\nonexistent-folder-xyz-999'])
    ).toBeNull()
  })
})
