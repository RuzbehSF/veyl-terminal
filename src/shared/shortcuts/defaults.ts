import type { ShortcutActionId, ShortcutBinding } from '../types'

export const DEFAULT_SHORTCUT_BINDINGS: Record<ShortcutActionId, ShortcutBinding> = {
  newTab: {
    id: 'newTab',
    label: 'New Tab',
    description: 'Open a new terminal tab with the default shell profile',
    category: 'Tabs',
    keys: 'Ctrl+Shift+T',
    defaultKeys: 'Ctrl+Shift+T'
  },
  closeTab: {
    id: 'closeTab',
    label: 'Close Tab',
    description: 'Close the active terminal tab and its sessions',
    category: 'Tabs',
    keys: 'Ctrl+Shift+W',
    defaultKeys: 'Ctrl+Shift+W'
  },
  nextTab: {
    id: 'nextTab',
    label: 'Next Tab',
    description: 'Switch to the next terminal tab',
    category: 'Tabs',
    keys: 'Ctrl+Tab',
    defaultKeys: 'Ctrl+Tab'
  },
  prevTab: {
    id: 'prevTab',
    label: 'Previous Tab',
    description: 'Switch to the previous terminal tab',
    category: 'Tabs',
    keys: 'Ctrl+Shift+Tab',
    defaultKeys: 'Ctrl+Shift+Tab'
  },
  splitVertical: {
    id: 'splitVertical',
    label: 'Split Vertically',
    description: 'Split the focused terminal pane left and right',
    category: 'Panes',
    keys: 'Ctrl+Shift+D',
    defaultKeys: 'Ctrl+Shift+D'
  },
  splitHorizontal: {
    id: 'splitHorizontal',
    label: 'Split Horizontally',
    description: 'Split the focused terminal pane top and bottom',
    category: 'Panes',
    keys: 'Ctrl+Shift+E',
    defaultKeys: 'Ctrl+Shift+E'
  },
  closePane: {
    id: 'closePane',
    label: 'Close Active Pane',
    description: 'Close the currently focused split pane',
    category: 'Panes',
    keys: 'Ctrl+Shift+X',
    defaultKeys: 'Ctrl+Shift+X'
  },
  commandPalette: {
    id: 'commandPalette',
    label: 'Command Palette',
    description: 'Open the Veyl command palette',
    category: 'Tools',
    keys: 'Ctrl+Shift+P',
    defaultKeys: 'Ctrl+Shift+P'
  },
  terminalSearch: {
    id: 'terminalSearch',
    label: 'Find in Terminal',
    description: 'Search text inside the active terminal buffer',
    category: 'Terminal',
    keys: 'Ctrl+Shift+F',
    defaultKeys: 'Ctrl+Shift+F'
  },
  openSettings: {
    id: 'openSettings',
    label: 'Open Settings',
    description: 'Open Veyl settings and preferences',
    category: 'Tools',
    keys: 'Ctrl+,',
    defaultKeys: 'Ctrl+,'
  },
  zoomIn: {
    id: 'zoomIn',
    label: 'Increase Font Size',
    description: 'Increase terminal font size by 1px',
    category: 'View',
    keys: 'Ctrl+Plus',
    defaultKeys: 'Ctrl+Plus'
  },
  zoomOut: {
    id: 'zoomOut',
    label: 'Decrease Font Size',
    description: 'Decrease terminal font size by 1px',
    category: 'View',
    keys: 'Ctrl+Minus',
    defaultKeys: 'Ctrl+Minus'
  },
  zoomReset: {
    id: 'zoomReset',
    label: 'Reset Font Size',
    description: 'Reset terminal font size to 14px',
    category: 'View',
    keys: 'Ctrl+0',
    defaultKeys: 'Ctrl+0'
  },
  toggleFullscreen: {
    id: 'toggleFullscreen',
    label: 'Toggle Fullscreen',
    description: 'Toggle application fullscreen window mode',
    category: 'View',
    keys: 'F11',
    defaultKeys: 'F11'
  },
  toggleFocusMode: {
    id: 'toggleFocusMode',
    label: 'Toggle Focus Mode',
    description: 'Hide status bar and extra chrome for distraction-free work',
    category: 'View',
    keys: 'Ctrl+Shift+M',
    defaultKeys: 'Ctrl+Shift+M'
  },
  openSnippets: {
    id: 'openSnippets',
    label: 'Saved Snippets',
    description: 'Open saved command snippets manager',
    category: 'Tools',
    keys: 'Ctrl+Shift+S',
    defaultKeys: 'Ctrl+Shift+S'
  },
  toggleAiPanel: {
    id: 'toggleAiPanel',
    label: 'Toggle AI Assistant',
    description: 'Open or close the optional AI assistant side panel',
    category: 'Tools',
    keys: 'Ctrl+Shift+I',
    defaultKeys: 'Ctrl+Shift+I'
  },
  clearTerminal: {
    id: 'clearTerminal',
    label: 'Clear Terminal Display',
    description: 'Clear scrollback and screen of the active terminal pane',
    category: 'Terminal',
    keys: 'Ctrl+Shift+K',
    defaultKeys: 'Ctrl+Shift+K'
  }
}

export const DEFAULT_SHORTCUT_MAP: Record<ShortcutActionId, string> = Object.fromEntries(
  Object.values(DEFAULT_SHORTCUT_BINDINGS).map((b) => [b.id, b.defaultKeys])
) as Record<ShortcutActionId, string>

export function normalizeKeyCombo(combo: string): string {
  const parts = combo
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean)

  const mods: string[] = []
  let mainKey = ''

  for (const part of parts) {
    const lower = part.toLowerCase()
    if (lower === 'ctrl' || lower === 'control') {
      if (!mods.includes('Ctrl')) mods.push('Ctrl')
    } else if (lower === 'shift') {
      if (!mods.includes('Shift')) mods.push('Shift')
    } else if (lower === 'alt') {
      if (!mods.includes('Alt')) mods.push('Alt')
    } else if (lower === 'meta' || lower === 'cmd' || lower === 'win') {
      if (!mods.includes('Meta')) mods.push('Meta')
    } else if (lower === '=' || lower === '+' || lower === 'plus') {
      mainKey = 'Plus'
    } else if (lower === '-' || lower === '_' || lower === 'minus') {
      mainKey = 'Minus'
    } else if (lower === 'comma') {
      mainKey = ','
    } else if (lower === 'tab') {
      mainKey = 'Tab'
    } else if (/^f\d{1,2}$/i.test(part)) {
      mainKey = part.toUpperCase()
    } else if (part.length === 1) {
      mainKey = part.toUpperCase()
    } else {
      mainKey = part
    }
  }

  const orderedMods = ['Ctrl', 'Alt', 'Shift', 'Meta'].filter((m) => mods.includes(m))
  return mainKey ? [...orderedMods, mainKey].join('+') : orderedMods.join('+')
}

export function eventToShortcutString(event: {
  key: string
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
  metaKey: boolean
}): string | null {
  const ignoredKeys = new Set(['Control', 'Shift', 'Alt', 'Meta', 'Dead'])
  if (ignoredKeys.has(event.key)) {
    return null
  }

  const mods: string[] = []
  if (event.ctrlKey) mods.push('Ctrl')
  if (event.altKey) mods.push('Alt')
  if (event.shiftKey) mods.push('Shift')
  if (event.metaKey) mods.push('Meta')

  let keyName = event.key
  if (keyName === '+' || keyName === '=') {
    keyName = 'Plus'
    // Don't require Shift for Ctrl+Plus when user presses Ctrl+=
    const shiftIdx = mods.indexOf('Shift')
    if (shiftIdx !== -1 && event.key === '+') {
      mods.splice(shiftIdx, 1)
    }
  } else if (keyName === '-' || keyName === '_') {
    keyName = 'Minus'
  } else if (keyName === 'Tab') {
    keyName = 'Tab'
  } else if (keyName.length === 1) {
    keyName = keyName.toUpperCase()
  }

  return normalizeKeyCombo([...mods, keyName].join('+'))
}

export function detectShortcutConflicts(
  shortcuts: Record<ShortcutActionId, string>
): Array<{ keys: string; actions: ShortcutActionId[] }> {
  const byKeys = new Map<string, ShortcutActionId[]>()
  for (const [actionId, rawKeys] of Object.entries(shortcuts) as Array<[ShortcutActionId, string]>) {
    if (!rawKeys) continue
    const norm = normalizeKeyCombo(rawKeys)
    const list = byKeys.get(norm) ?? []
    list.push(actionId)
    byKeys.set(norm, list)
  }

  const conflicts: Array<{ keys: string; actions: ShortcutActionId[] }> = []
  for (const [keys, actions] of byKeys.entries()) {
    if (actions.length > 1) {
      conflicts.push({ keys, actions })
    }
  }
  return conflicts
}
