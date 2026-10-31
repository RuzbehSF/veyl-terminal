import type {
  AiQueryRequest,
  AiQueryResponse,
  AppSettings,
  GitContextInfo,
  PersistedSessionLayout,
  PtyDataEvent,
  PtyExitEvent,
  PtySpawnOptions,
  PtySpawnResult,
  ShellProfile
} from '../types'

export const IPC_CHANNELS = {
  // Window controls
  WINDOW_MINIMIZE: 'veyl:window:minimize',
  WINDOW_MAXIMIZE: 'veyl:window:maximize',
  WINDOW_CLOSE: 'veyl:window:close',
  WINDOW_IS_MAXIMIZED: 'veyl:window:is-maximized',
  WINDOW_TOGGLE_FULLSCREEN: 'veyl:window:toggle-fullscreen',
  WINDOW_MAXIMIZED_CHANGED: 'veyl:window:maximized-changed',

  // PTY operations
  PTY_SPAWN: 'veyl:pty:spawn',
  PTY_WRITE: 'veyl:pty:write',
  PTY_RESIZE: 'veyl:pty:resize',
  PTY_KILL: 'veyl:pty:kill',
  PTY_DATA: 'veyl:pty:data',
  PTY_EXIT: 'veyl:pty:exit',
  PTY_LIST_PROFILES: 'veyl:pty:list-profiles',

  // Settings & persistence
  SETTINGS_LOAD: 'veyl:settings:load',
  SETTINGS_SAVE: 'veyl:settings:save',
  SETTINGS_RESET: 'veyl:settings:reset',
  SESSION_LAYOUT_LOAD: 'veyl:session-layout:load',
  SESSION_LAYOUT_SAVE: 'veyl:session-layout:save',

  // Native dialogs & OS integration
  SYSTEM_PICK_DIRECTORY: 'veyl:system:pick-directory',
  SYSTEM_OPEN_EXTERNAL: 'veyl:system:open-external',
  SYSTEM_GIT_CONTEXT: 'veyl:system:git-context',
  SYSTEM_GET_APP_INFO: 'veyl:system:get-app-info',
  SYSTEM_GET_INITIAL_CWD: 'veyl:system:get-initial-cwd',
  SYSTEM_OPEN_DIRECTORY: 'veyl:system:open-directory',
  SYSTEM_CONTEXT_MENU_STATUS: 'veyl:system:context-menu-status',
  SYSTEM_CONTEXT_MENU_REGISTER: 'veyl:system:context-menu-register',
  SYSTEM_CONTEXT_MENU_UNREGISTER: 'veyl:system:context-menu-unregister',

  // Optional AI
  AI_HAS_API_KEY: 'veyl:ai:has-api-key',
  AI_SET_API_KEY: 'veyl:ai:set-api-key',
  AI_CLEAR_API_KEY: 'veyl:ai:clear-api-key',
  AI_QUERY: 'veyl:ai:query'
} as const

export interface AppInfo {
  name: string
  productName: string
  version: string
  electronVersion: string
  nodeVersion: string
  chromeVersion: string
  platform: string
  arch: string
  userDataPath: string
  homedir: string
}

export interface VeylApi {
  window: {
    minimize: () => Promise<void>
    maximizeOrRestore: () => Promise<boolean>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    toggleFullscreen: () => Promise<boolean>
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void
  }
  pty: {
    listProfiles: () => Promise<ShellProfile[]>
    spawn: (options: PtySpawnOptions) => Promise<PtySpawnResult>
    write: (sessionId: string, data: string) => void
    resize: (sessionId: string, cols: number, rows: number) => void
    kill: (sessionId: string) => Promise<void>
    onData: (callback: (event: PtyDataEvent) => void) => () => void
    onExit: (callback: (event: PtyExitEvent) => void) => () => void
  }
  settings: {
    load: () => Promise<AppSettings>
    save: (settings: AppSettings) => Promise<AppSettings>
    reset: () => Promise<AppSettings>
    loadSessionLayout: () => Promise<PersistedSessionLayout | null>
    saveSessionLayout: (layout: PersistedSessionLayout) => Promise<void>
  }
  system: {
    pickDirectory: (defaultPath?: string) => Promise<string | null>
    openExternal: (url: string) => Promise<boolean>
    getGitContext: (cwd: string) => Promise<GitContextInfo>
    getAppInfo: () => Promise<AppInfo>
    getInitialLaunchDirectory: () => Promise<string | null>
    onOpenDirectory: (callback: (cwd: string) => void) => () => void
    getContextMenuStatus: () => Promise<boolean>
    registerContextMenu: () => Promise<boolean>
    unregisterContextMenu: () => Promise<boolean>
  }
  ai: {
    hasApiKey: () => Promise<boolean>
    setApiKey: (apiKey: string) => Promise<boolean>
    clearApiKey: () => Promise<boolean>
    query: (request: AiQueryRequest) => Promise<AiQueryResponse>
  }
}
