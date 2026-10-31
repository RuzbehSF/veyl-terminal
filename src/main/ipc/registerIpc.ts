import { homedir } from 'node:os'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { IPC_CHANNELS, type AppInfo } from '@shared/contracts/ipc'
import {
  AiKeyInputSchema,
  AiQueryInputSchema,
  ExternalUrlInputSchema,
  GitContextQuerySchema,
  PtyKillInputSchema,
  PtyResizeInputSchema,
  PtySpawnInputSchema,
  PtyWriteInputSchema
} from '@shared/schemas/settings.schema'
import { assertTrustedSender, isSafeExternalUrl } from '../security/validator'
import type { PtyManager } from '../terminal/PtyManager'
import type { SettingsStore } from '../settings/SettingsStore'
import type { GitContextService } from '../services/GitContextService'
import type { AiService } from '../services/AiService'
import type { ExplorerContextMenuService } from '../services/ExplorerContextMenuService'

export interface IpcDependencies {
  getMainWindow: () => BrowserWindow | null
  ptyManager: PtyManager
  settingsStore: SettingsStore
  gitContextService: GitContextService
  aiService: AiService
  explorerContextMenuService: ExplorerContextMenuService
  getInitialLaunchDirectory: () => string | null
}

export function registerIpcHandlers(deps: IpcDependencies): void {
  const {
    getMainWindow,
    ptyManager,
    settingsStore,
    gitContextService,
    aiService,
    explorerContextMenuService,
    getInitialLaunchDirectory
  } = deps

  // Window controls
  ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, (event) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    if (win && !win.isDestroyed()) {
      win.minimize()
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_MAXIMIZE, (event) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    if (!win || win.isDestroyed()) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, (event) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    if (win && !win.isDestroyed()) {
      win.close()
    }
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_IS_MAXIMIZED, (event) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    return Boolean(win && !win.isDestroyed() && win.isMaximized())
  })

  ipcMain.handle(IPC_CHANNELS.WINDOW_TOGGLE_FULLSCREEN, (event) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    if (!win || win.isDestroyed()) return false
    const nextState = !win.isFullScreen()
    win.setFullScreen(nextState)
    return nextState
  })

  // PTY handlers
  ipcMain.handle(IPC_CHANNELS.PTY_LIST_PROFILES, (event) => {
    assertTrustedSender(event)
    return ptyManager.listProfiles()
  })

  ipcMain.handle(IPC_CHANNELS.PTY_SPAWN, (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const input = PtySpawnInputSchema.parse(rawInput)
    return ptyManager.spawnSession(input)
  })

  ipcMain.on(IPC_CHANNELS.PTY_WRITE, (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const parsed = PtyWriteInputSchema.safeParse(rawInput)
    if (!parsed.success) return
    ptyManager.write(parsed.data.sessionId, parsed.data.data)
  })

  ipcMain.on(IPC_CHANNELS.PTY_RESIZE, (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const parsed = PtyResizeInputSchema.safeParse(rawInput)
    if (!parsed.success) return
    ptyManager.resize(parsed.data.sessionId, parsed.data.cols, parsed.data.rows)
  })

  ipcMain.handle(IPC_CHANNELS.PTY_KILL, (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const input = PtyKillInputSchema.parse(rawInput)
    ptyManager.kill(input.sessionId)
  })

  // Settings & layout persistence
  ipcMain.handle(IPC_CHANNELS.SETTINGS_LOAD, (event) => {
    assertTrustedSender(event)
    return settingsStore.load()
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE, (event, rawSettings: unknown) => {
    assertTrustedSender(event)
    return settingsStore.save(rawSettings)
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_RESET, (event) => {
    assertTrustedSender(event)
    return settingsStore.reset()
  })

  ipcMain.handle(IPC_CHANNELS.SESSION_LAYOUT_LOAD, (event) => {
    assertTrustedSender(event)
    return settingsStore.loadSessionLayout()
  })

  ipcMain.handle(IPC_CHANNELS.SESSION_LAYOUT_SAVE, (event, rawLayout: unknown) => {
    assertTrustedSender(event)
    settingsStore.saveSessionLayout(rawLayout)
  })

  // System & Developer Context
  ipcMain.handle(IPC_CHANNELS.SYSTEM_PICK_DIRECTORY, async (event, defaultPath?: unknown) => {
    assertTrustedSender(event)
    const win = getMainWindow()
    if (!win || win.isDestroyed()) return null

    const result = await dialog.showOpenDialog(win, {
      title: 'Select Working Directory',
      defaultPath: typeof defaultPath === 'string' && defaultPath.length > 0 ? defaultPath : homedir(),
      properties: ['openDirectory', 'dontAddToRecent']
    })

    if (result.canceled || result.filePaths.length === 0) {
      return null
    }
    return result.filePaths[0] ?? null
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_OPEN_EXTERNAL, async (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const parsed = ExternalUrlInputSchema.safeParse(rawInput)
    if (!parsed.success || !isSafeExternalUrl(parsed.data.url)) {
      return false
    }
    await shell.openExternal(parsed.data.url)
    return true
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_GIT_CONTEXT, async (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const parsed = GitContextQuerySchema.parse(rawInput)
    return gitContextService.getContext(parsed.cwd)
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_APP_INFO, (event): AppInfo => {
    assertTrustedSender(event)
    return {
      name: 'veyl-terminal',
      productName: 'Veyl Terminal',
      version: app.getVersion() || '1.0.0',
      electronVersion: process.versions.electron ?? '',
      nodeVersion: process.versions.node ?? '',
      chromeVersion: process.versions.chrome ?? '',
      platform: process.platform,
      arch: process.arch,
      userDataPath: app.getPath('userData'),
      homedir: homedir()
    }
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_INITIAL_CWD, (event) => {
    assertTrustedSender(event)
    return getInitialLaunchDirectory()
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_CONTEXT_MENU_STATUS, (event) => {
    assertTrustedSender(event)
    return explorerContextMenuService.isRegistered()
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_CONTEXT_MENU_REGISTER, (event) => {
    assertTrustedSender(event)
    return explorerContextMenuService.register()
  })

  ipcMain.handle(IPC_CHANNELS.SYSTEM_CONTEXT_MENU_UNREGISTER, (event) => {
    assertTrustedSender(event)
    return explorerContextMenuService.unregister()
  })

  // Optional AI
  ipcMain.handle(IPC_CHANNELS.AI_HAS_API_KEY, (event) => {
    assertTrustedSender(event)
    return aiService.hasApiKey()
  })

  ipcMain.handle(IPC_CHANNELS.AI_SET_API_KEY, (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const parsed = AiKeyInputSchema.parse(rawInput)
    return aiService.setApiKey(parsed.apiKey)
  })

  ipcMain.handle(IPC_CHANNELS.AI_CLEAR_API_KEY, (event) => {
    assertTrustedSender(event)
    return aiService.clearApiKey()
  })

  ipcMain.handle(IPC_CHANNELS.AI_QUERY, async (event, rawInput: unknown) => {
    assertTrustedSender(event)
    const request = AiQueryInputSchema.parse(rawInput)
    const currentSettings = settingsStore.load()
    return aiService.query(request, currentSettings.ai)
  })
}
