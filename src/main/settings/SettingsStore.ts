import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { AppSettings, PersistedSessionLayout } from '@shared/types'
import {
  DEFAULT_SETTINGS,
  PersistedSessionLayoutSchema,
  migrateAndValidateSettings
} from '@shared/schemas/settings.schema'

export class SettingsStore {
  private readonly storageDir: string
  private readonly settingsPath: string
  private readonly sessionLayoutPath: string
  private currentSettings: AppSettings | null = null

  constructor(storageDir: string) {
    this.storageDir = storageDir
    this.settingsPath = join(storageDir, 'veyl-settings.v1.json')
    this.sessionLayoutPath = join(storageDir, 'veyl-session-layout.v1.json')
    mkdirSync(this.storageDir, { recursive: true })
  }

  public load(): AppSettings {
    if (this.currentSettings) {
      return structuredClone(this.currentSettings)
    }

    if (!existsSync(this.settingsPath)) {
      const defaults = structuredClone(DEFAULT_SETTINGS)
      this.currentSettings = defaults
      this.atomicWriteJson(this.settingsPath, defaults)
      return structuredClone(defaults)
    }

    try {
      const rawContent = readFileSync(this.settingsPath, 'utf-8')
      const parsedJson = JSON.parse(rawContent) as unknown
      const validated = migrateAndValidateSettings(parsedJson)
      this.currentSettings = validated
      return structuredClone(validated)
    } catch {
      // Back up corrupt file and recover gracefully
      try {
        const backupPath = `${this.settingsPath}.corrupt-${Date.now()}.bak`
        renameSync(this.settingsPath, backupPath)
      } catch {
        // Ignore backup rename failure
      }
      const recovered = structuredClone(DEFAULT_SETTINGS)
      this.currentSettings = recovered
      this.atomicWriteJson(this.settingsPath, recovered)
      return structuredClone(recovered)
    }
  }

  public save(nextSettings: unknown): AppSettings {
    const validated = migrateAndValidateSettings(nextSettings)
    this.currentSettings = validated
    this.atomicWriteJson(this.settingsPath, validated)
    return structuredClone(validated)
  }

  public reset(): AppSettings {
    const defaults = structuredClone(DEFAULT_SETTINGS)
    this.currentSettings = defaults
    this.atomicWriteJson(this.settingsPath, defaults)
    return structuredClone(defaults)
  }

  public loadSessionLayout(): PersistedSessionLayout | null {
    if (!existsSync(this.sessionLayoutPath)) {
      return null
    }
    try {
      const rawContent = readFileSync(this.sessionLayoutPath, 'utf-8')
      const parsed = JSON.parse(rawContent) as unknown
      const validated = PersistedSessionLayoutSchema.safeParse(parsed)
      return validated.success ? validated.data : null
    } catch {
      return null
    }
  }

  public saveSessionLayout(layout: unknown): void {
    const validated = PersistedSessionLayoutSchema.safeParse(layout)
    if (!validated.success) {
      return
    }
    this.atomicWriteJson(this.sessionLayoutPath, validated.data)
  }

  private atomicWriteJson(targetPath: string, data: unknown): void {
    mkdirSync(this.storageDir, { recursive: true })
    const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`
    const serialized = JSON.stringify(data, null, 2)
    writeFileSync(tempPath, serialized, { encoding: 'utf-8' })
    try {
      renameSync(tempPath, targetPath)
    } catch {
      // Fallback on Windows if target file is briefly locked by antivirus/indexer
      writeFileSync(targetPath, serialized, { encoding: 'utf-8' })
    }
  }
}
