export type ShellKind = 'pwsh' | 'powershell' | 'cmd' | 'wsl' | 'gitbash' | 'custom'

export interface ShellProfile {
  id: string
  name: string
  kind: ShellKind
  executable: string
  args: string[]
  cwd?: string
  icon: ShellKind
  available: boolean
  isBuiltIn: boolean
}

export type ThemeId = 'veyl-dark' | 'midnight' | 'aurora' | 'tokyo' | 'minimal-light'

export interface TerminalAnsiColors {
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
  brightBlack: string
  brightRed: string
  brightGreen: string
  brightYellow: string
  brightBlue: string
  brightMagenta: string
  brightCyan: string
  brightWhite: string
}

export interface ThemeDefinition {
  id: ThemeId
  name: string
  description: string
  isDark: boolean
  ui: {
    appBackground: string
    primarySurface: string
    secondarySurface: string
    elevatedSurface: string
    primaryText: string
    secondaryText: string
    mutedText: string
    accent: string
    accentHover: string
    border: string
    success: string
    warning: string
    error: string
  }
  terminal: {
    background: string
    foreground: string
    cursor: string
    cursorAccent: string
    selectionBackground: string
    ansi: TerminalAnsiColors
  }
}

export type CursorStyle = 'block' | 'bar' | 'underline'
export type UiDensity = 'compact' | 'comfortable'
export type AiProviderKind = 'openai-compatible' | 'gemini' | 'anthropic'

export type ShortcutActionId =
  | 'newTab'
  | 'closeTab'
  | 'nextTab'
  | 'prevTab'
  | 'splitVertical'
  | 'splitHorizontal'
  | 'closePane'
  | 'commandPalette'
  | 'terminalSearch'
  | 'openSettings'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomReset'
  | 'toggleFullscreen'
  | 'toggleFocusMode'
  | 'openSnippets'
  | 'toggleAiPanel'
  | 'clearTerminal'

export interface ShortcutBinding {
  id: ShortcutActionId
  label: string
  description: string
  category: 'Tabs' | 'Panes' | 'Terminal' | 'View' | 'Tools'
  keys: string
  defaultKeys: string
}

export interface Snippet {
  id: string
  name: string
  command: string
  description: string
  tags: string[]
  createdAt: number
  updatedAt: number
}

export interface AiSettings {
  enabled: boolean
  provider: AiProviderKind
  baseUrl: string
  model: string
}

export interface SshServer {
  id: string
  name: string
  host: string
  username: string
  port: number
  identityFile: string
  color: string
  icon: 'server' | 'cloud' | 'shield'
}

export interface AppSettings {
  version: number
  // Appearance
  theme: ThemeId
  accentColor: string
  animationsEnabled: boolean
  reducedMotion: boolean
  uiDensity: UiDensity
  statusBarVisible: boolean
  // Terminal
  defaultProfileId: string
  fontFamily: string
  fontSize: number
  fontWeight: 'normal' | '500' | '600' | 'bold'
  lineHeight: number
  ligatures: boolean
  cursorStyle: CursorStyle
  cursorBlink: boolean
  terminalPadding: number
  scrollback: number
  defaultWorkingDirectory: string
  copyOnSelect: boolean
  rightClickPaste: boolean
  restoreSessionOnStartup: boolean
  // Custom Profiles
  customProfiles: ShellProfile[]
  sshServers: SshServer[]
  // Shortcuts override map (actionId -> key combo string)
  shortcuts: Record<ShortcutActionId, string>
  // Saved Snippets
  snippets: Snippet[]
  // Optional AI
  ai: AiSettings
  // Onboarding
  dismissedOnboardingHint: boolean
}

export type SplitDirection = 'horizontal' | 'vertical'

export interface PaneLeafNode {
  type: 'leaf'
  id: string
  sessionId: string | null
  profileId: string
  cwd: string
  title: string
}

export interface PaneSplitNode {
  type: 'split'
  id: string
  direction: SplitDirection
  ratio: number
  first: SplitNode
  second: SplitNode
}

export type SplitNode = PaneLeafNode | PaneSplitNode

export interface TerminalTab {
  id: string
  title: string
  customTitle?: string
  profileId: string
  root: SplitNode
  activePaneId: string
  createdAt: number
}

export interface PersistedSessionLayout {
  version: number
  tabs: Array<{
    title: string
    customTitle?: string
    profileId: string
    root: SplitNode
  }>
  activeTabIndex: number
}

export interface PtySpawnOptions {
  profileId: string
  cwd?: string
  cols: number
  rows: number
}

export interface PtySpawnResult {
  sessionId: string
  pid: number
  profile: ShellProfile
  cwd: string
}

export interface PtyDataEvent {
  sessionId: string
  data: string
}

export interface PtyExitEvent {
  sessionId: string
  exitCode: number
  signal?: number
}

export interface GitContextInfo {
  cwd: string
  isRepo: boolean
  branch: string | null
  isDirty: boolean
  ahead: number
  behind: number
}

export type AiTaskKind = 'generate' | 'explain' | 'fix-error' | 'chat'

export interface AiQueryRequest {
  task: AiTaskKind
  prompt: string
  shellKind: ShellKind
  selectedContext?: string
}

export interface AiQueryResponse {
  content: string
  suggestedCommand?: string
  explanation: string
  model: string
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  task: AiTaskKind
  content: string
  suggestedCommand?: string
  timestamp: number
  isError?: boolean
}
