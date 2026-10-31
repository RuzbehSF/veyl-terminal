import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import { IPC_CHANNELS } from '@shared/contracts/ipc'
import { isSafeExternalUrl } from '../security/validator'

export function createMainWindow(): BrowserWindow {
  const iconCandidate = join(__dirname, '../../resources/icons/icon.ico')
  const fallbackIcon = join(process.resourcesPath, 'resources/icons/icon.ico')
  const iconPath = existsSync(iconCandidate)
    ? iconCandidate
    : existsSync(fallbackIcon)
      ? fallbackIcon
      : undefined

  const mainWindow = new BrowserWindow({
    width: 1240,
    height: 780,
    minWidth: 720,
    minHeight: 460,
    title: 'Veyl',
    frame: false,
    show: false,
    backgroundColor: '#090B10',
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      webSecurity: true,
      allowRunningInsecureContent: false
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    mainWindow.focus()
  })

  mainWindow.on('maximize', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, true)
    }
  })

  mainWindow.on('unmaximize', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.webContents.send(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, false)
    }
  })

  // Prevent arbitrary popup windows and only allow safe external links
  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (isSafeExternalUrl(details.url)) {
      void shell.openExternal(details.url)
    }
    return { action: 'deny' }
  })

  // Prevent navigation away from the application UI
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const devServerUrl = process.env.ELECTRON_RENDERER_URL
    if (devServerUrl && navigationUrl.startsWith(devServerUrl)) {
      return
    }
    event.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}
