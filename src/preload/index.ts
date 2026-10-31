import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC_CHANNELS, type VeylApi } from '@shared/contracts/ipc'
import type {
  AiQueryRequest,
  AppSettings,
  PersistedSessionLayout,
  PtyDataEvent,
  PtyExitEvent,
  PtySpawnOptions
} from '@shared/types'

const veylApi: VeylApi = {
  window: {
    minimize: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
    maximizeOrRestore: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MAXIMIZE),
    close: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE),
    isMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_IS_MAXIMIZED),
    toggleFullscreen: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_TOGGLE_FULLSCREEN),
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => {
      const handler = (_event: IpcRendererEvent, isMaximized: boolean): void => {
        callback(Boolean(isMaximized))
      }
      ipcRenderer.on(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.WINDOW_MAXIMIZED_CHANGED, handler)
      }
    }
  },
  pty: {
    listProfiles: () => ipcRenderer.invoke(IPC_CHANNELS.PTY_LIST_PROFILES),
    spawn: (options: PtySpawnOptions) => ipcRenderer.invoke(IPC_CHANNELS.PTY_SPAWN, options),
    write: (sessionId: string, data: string) => {
      ipcRenderer.send(IPC_CHANNELS.PTY_WRITE, { sessionId, data })
    },
    resize: (sessionId: string, cols: number, rows: number) => {
      ipcRenderer.send(IPC_CHANNELS.PTY_RESIZE, { sessionId, cols, rows })
    },
    kill: (sessionId: string) => ipcRenderer.invoke(IPC_CHANNELS.PTY_KILL, { sessionId }),
    onData: (callback: (event: PtyDataEvent) => void) => {
      const handler = (_event: IpcRendererEvent, payload: PtyDataEvent): void => {
        callback(payload)
      }
      ipcRenderer.on(IPC_CHANNELS.PTY_DATA, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.PTY_DATA, handler)
      }
    },
    onExit: (callback: (event: PtyExitEvent) => void) => {
      const handler = (_event: IpcRendererEvent, payload: PtyExitEvent): void => {
        callback(payload)
      }
      ipcRenderer.on(IPC_CHANNELS.PTY_EXIT, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.PTY_EXIT, handler)
      }
    }
  },
  settings: {
    load: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_LOAD),
    save: (settings: AppSettings) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE, settings),
    reset: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_RESET),
    loadSessionLayout: () => ipcRenderer.invoke(IPC_CHANNELS.SESSION_LAYOUT_LOAD),
    saveSessionLayout: (layout: PersistedSessionLayout) =>
      ipcRenderer.invoke(IPC_CHANNELS.SESSION_LAYOUT_SAVE, layout)
  },
  system: {
    pickDirectory: (defaultPath?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_PICK_DIRECTORY, defaultPath),
    openExternal: (url: string) => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_OPEN_EXTERNAL, { url }),
    getGitContext: (cwd: string) => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GIT_CONTEXT, { cwd }),
    getAppInfo: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GET_APP_INFO),
    getInitialLaunchDirectory: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GET_INITIAL_CWD),
    onOpenDirectory: (callback: (cwd: string) => void) => {
      const handler = (_event: IpcRendererEvent, cwd: string): void => {
        if (typeof cwd === 'string' && cwd.length > 0) {
          callback(cwd)
        }
      }
      ipcRenderer.on(IPC_CHANNELS.SYSTEM_OPEN_DIRECTORY, handler)
      return () => {
        ipcRenderer.removeListener(IPC_CHANNELS.SYSTEM_OPEN_DIRECTORY, handler)
      }
    },
    getContextMenuStatus: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_CONTEXT_MENU_STATUS),
    registerContextMenu: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_CONTEXT_MENU_REGISTER),
    unregisterContextMenu: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_CONTEXT_MENU_UNREGISTER)
  },
  ai: {
    hasApiKey: () => ipcRenderer.invoke(IPC_CHANNELS.AI_HAS_API_KEY),
    setApiKey: (apiKey: string) => ipcRenderer.invoke(IPC_CHANNELS.AI_SET_API_KEY, { apiKey }),
    clearApiKey: () => ipcRenderer.invoke(IPC_CHANNELS.AI_CLEAR_API_KEY),
    query: (request: AiQueryRequest) => ipcRenderer.invoke(IPC_CHANNELS.AI_QUERY, request)
  }
}

contextBridge.exposeInMainWorld('veyl', veylApi)
