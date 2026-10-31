import { app, BrowserWindow } from 'electron'
import { IPC_CHANNELS } from '@shared/contracts/ipc'
import { createMainWindow } from './windows/MainWindow'
import { PtyManager } from './terminal/PtyManager'
import { SettingsStore } from './settings/SettingsStore'
import { GitContextService } from './services/GitContextService'
import { AiService } from './services/AiService'
import {
  ExplorerContextMenuService,
  extractLaunchDirectory
} from './services/ExplorerContextMenuService'
import { registerIpcHandlers } from './ipc/registerIpc'

if (process.env.VEYL_TEST_USER_DATA) {
  app.setPath('userData', process.env.VEYL_TEST_USER_DATA)
}

app.setName('Veyl')
if (process.platform === 'win32') {
  app.setAppUserModelId('com.veyl.terminal')
}

let mainWindow: BrowserWindow | null = null
let ptyManager: PtyManager | null = null
let initialLaunchDirectory: string | null = null

const isTestEnv = Boolean(process.env.VEYL_TEST_USER_DATA || process.env.VITEST)
const hasSingleInstanceLock = isTestEnv ? true : app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    const requestedDir = extractLaunchDirectory(commandLine, app.getAppPath())
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
      if (requestedDir) {
        mainWindow.webContents.send(IPC_CHANNELS.SYSTEM_OPEN_DIRECTORY, requestedDir)
      }
    }
  })

  void app.whenReady().then(() => {
    initialLaunchDirectory = extractLaunchDirectory(process.argv, app.getAppPath())

    const userDataDir = app.getPath('userData')
    const settingsStore = new SettingsStore(userDataDir)
    const gitContextService = new GitContextService()
    const aiService = new AiService(userDataDir)
    const explorerContextMenuService = new ExplorerContextMenuService()

    ptyManager = new PtyManager(
      {
        onData: (payload) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send(IPC_CHANNELS.PTY_DATA, payload)
          }
        },
        onExit: (payload) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send(IPC_CHANNELS.PTY_EXIT, payload)
          }
        }
      },
      () => settingsStore.load().customProfiles,
      () => settingsStore.load().sshServers
    )

    registerIpcHandlers({
      getMainWindow: () => mainWindow,
      ptyManager,
      settingsStore,
      gitContextService,
      aiService,
      explorerContextMenuService,
      getInitialLaunchDirectory: () => {
        const dir = initialLaunchDirectory
        // Consume once on initial startup so subsequent reloads don't duplicate
        initialLaunchDirectory = null
        return dir
      }
    })

    mainWindow = createMainWindow()

    mainWindow.on('closed', () => {
      mainWindow = null
      ptyManager?.disposeAll()
    })

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createMainWindow()
      }
    })
  })
}

app.on('before-quit', () => {
  ptyManager?.disposeAll()
})

app.on('window-all-closed', () => {
  ptyManager?.disposeAll()
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
