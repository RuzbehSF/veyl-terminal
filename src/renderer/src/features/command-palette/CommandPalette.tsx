import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  Search,
  Plus,
  Columns2,
  Rows2,
  X,
  Settings,
  Palette,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Bookmark,
  Sparkles,
  Trash2,
  Terminal,
  Copy,
  Layout
} from 'lucide-react'
import { useAppStore } from '../../stores/useAppStore'
import { THEME_LIST } from '@shared/themes/themes'
import { clearPaneTerminal } from '../../utils/terminalRegistry'
import { filterPaletteCommands, type PaletteCommandItem } from './commands'

export const CommandPalette: React.FC = () => {
  const open = useAppStore((s) => s.commandPaletteOpen)
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const settings = useAppStore((s) => s.settings)
  const profiles = useAppStore((s) => s.profiles)
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const focusMode = useAppStore((s) => s.focusMode)
  const aiPanelOpen = useAppStore((s) => s.aiPanelOpen)
  const recentCommandIds = useAppStore((s) => s.recentCommandIds)

  const createTab = useAppStore((s) => s.createTab)
  const closeTab = useAppStore((s) => s.closeTab)
  const duplicateTab = useAppStore((s) => s.duplicateTab)
  const splitPane = useAppStore((s) => s.splitPane)
  const closePane = useAppStore((s) => s.closePane)
  const focusAdjacentPane = useAppStore((s) => s.focusAdjacentPane)
  const setSettingsModalOpen = useAppStore((s) => s.setSettingsModalOpen)
  const setSnippetsModalOpen = useAppStore((s) => s.setSnippetsModalOpen)
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen)
  const setFocusMode = useAppStore((s) => s.setFocusMode)
  const togglePaneSearch = useAppStore((s) => s.togglePaneSearch)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const setTheme = useAppStore((s) => s.setTheme)
  const recordRecentCommand = useAppStore((s) => s.recordRecentCommand)

  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const activeTab = tabs.find((t) => t.id === activeTabId)

  const commands = useMemo<PaletteCommandItem[]>(() => {
    const sc = settings.shortcuts
    const list: PaletteCommandItem[] = [
      {
        id: 'new-terminal',
        title: 'New Terminal Tab',
        description: 'Open a new terminal tab with your default profile',
        category: 'Tabs',
        shortcut: sc.newTab,
        keywords: ['new', 'tab', 'terminal', 'shell', 'open'],
        action: () => createTab()
      }
    ]

    for (const prof of profiles) {
      if (prof.available) {
        list.push({
          id: `new-profile-${prof.id}`,
          title: `New ${prof.name} Tab`,
          description: `Launch a new ${prof.name} (${prof.executable}) session`,
          category: 'Tabs',
          keywords: ['new', 'tab', prof.name.toLowerCase(), prof.kind],
          action: () => createTab(prof.id)
        })
      }
    }

    list.push(
      {
        id: 'split-vertical',
        title: 'Split Pane Vertically',
        description: 'Split the active terminal pane into left and right panes',
        category: 'Panes',
        shortcut: sc.splitVertical,
        keywords: ['split', 'vertical', 'pane', 'column', 'side'],
        action: () => splitPane('vertical')
      },
      {
        id: 'split-horizontal',
        title: 'Split Pane Horizontally',
        description: 'Split the active terminal pane into top and bottom panes',
        category: 'Panes',
        shortcut: sc.splitHorizontal,
        keywords: ['split', 'horizontal', 'pane', 'row', 'stack'],
        action: () => splitPane('horizontal')
      },
      {
        id: 'focus-next-pane',
        title: 'Focus Next Split Pane',
        description: 'Move keyboard focus to the next split pane in the current tab',
        category: 'Panes',
        keywords: ['focus', 'next', 'pane', 'switch'],
        action: () => focusAdjacentPane(1)
      },
      {
        id: 'close-pane',
        title: 'Close Active Pane',
        description: 'Terminate and close the currently focused split pane',
        category: 'Panes',
        shortcut: sc.closePane,
        keywords: ['close', 'pane', 'kill', 'remove'],
        action: () => closePane()
      },
      {
        id: 'duplicate-tab',
        title: 'Duplicate Active Tab',
        description: 'Open a new tab with the same profile and working directory',
        category: 'Tabs',
        keywords: ['duplicate', 'clone', 'copy', 'tab'],
        action: () => {
          if (activeTab) duplicateTab(activeTab.id)
        }
      },
      {
        id: 'close-tab',
        title: 'Close Active Tab',
        description: 'Close the active tab and terminate its shell sessions',
        category: 'Tabs',
        shortcut: sc.closeTab,
        keywords: ['close', 'tab', 'kill'],
        action: () => {
          if (activeTab) closeTab(activeTab.id)
        }
      },
      {
        id: 'find-text',
        title: 'Find in Terminal',
        description: 'Search text inside the active terminal buffer',
        category: 'Terminal',
        shortcut: sc.terminalSearch,
        keywords: ['find', 'search', 'text', 'buffer'],
        action: () => togglePaneSearch(undefined, true)
      },
      {
        id: 'clear-terminal',
        title: 'Clear Terminal Display',
        description: 'Clear scrollback and screen of the active terminal pane',
        category: 'Terminal',
        shortcut: sc.clearTerminal,
        keywords: ['clear', 'cls', 'reset', 'screen'],
        action: () => {
          if (activeTab) clearPaneTerminal(activeTab.activePaneId)
        }
      },
      {
        id: 'open-snippets',
        title: 'Open Saved Snippets',
        description: 'Search, manage, and insert saved command snippets',
        category: 'Tools',
        shortcut: sc.openSnippets,
        keywords: ['snippets', 'commands', 'macros', 'saved', 'bookmarks'],
        action: () => setSnippetsModalOpen(true)
      },
      {
        id: 'toggle-ai',
        title: aiPanelOpen ? 'Hide AI Assistant Panel' : 'Open AI Assistant Panel',
        description: 'Generate or explain shell commands with the optional AI assistant',
        category: 'Tools',
        shortcut: sc.toggleAiPanel,
        keywords: ['ai', 'assistant', 'explain', 'generate', 'help'],
        action: () => setAiPanelOpen(!aiPanelOpen)
      },
      {
        id: 'open-settings',
        title: 'Open Settings',
        description: 'Configure appearance, fonts, profiles, shortcuts, and AI',
        category: 'Tools',
        shortcut: sc.openSettings,
        keywords: ['settings', 'preferences', 'config', 'options'],
        action: () => setSettingsModalOpen(true, 'appearance')
      },
      {
        id: 'zoom-in',
        title: 'Increase Font Size',
        description: `Increase terminal font size (currently ${settings.fontSize}px)`,
        category: 'View',
        shortcut: sc.zoomIn,
        keywords: ['zoom', 'font', 'size', 'increase', 'larger', 'bigger'],
        action: () =>
          void updateSettings({ fontSize: Math.min(32, settings.fontSize + 1) })
      },
      {
        id: 'zoom-out',
        title: 'Decrease Font Size',
        description: `Decrease terminal font size (currently ${settings.fontSize}px)`,
        category: 'View',
        shortcut: sc.zoomOut,
        keywords: ['zoom', 'font', 'size', 'decrease', 'smaller'],
        action: () =>
          void updateSettings({ fontSize: Math.max(10, settings.fontSize - 1) })
      },
      {
        id: 'zoom-reset',
        title: 'Reset Font Size to Default (14px)',
        description: 'Restore default 14px terminal typography',
        category: 'View',
        shortcut: sc.zoomReset,
        keywords: ['zoom', 'reset', 'font', 'default'],
        action: () => void updateSettings({ fontSize: 14 })
      },
      {
        id: 'toggle-status-bar',
        title: settings.statusBarVisible ? 'Hide Status Bar' : 'Show Status Bar',
        description: 'Toggle visibility of the bottom developer status bar',
        category: 'View',
        keywords: ['status', 'bar', 'bottom', 'toggle', 'hide', 'show'],
        action: () => void updateSettings({ statusBarVisible: !settings.statusBarVisible })
      },
      {
        id: 'toggle-focus-mode',
        title: focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode',
        description: 'Toggle distraction-free terminal focus mode',
        category: 'View',
        shortcut: sc.toggleFocusMode,
        keywords: ['focus', 'zen', 'distraction', 'mode'],
        action: () => setFocusMode(!focusMode)
      },
      {
        id: 'register-explorer-menu',
        title: 'Add "Open in Veyl Terminal" to Windows Right-Click Menu',
        description: 'Register Veyl in Windows File Explorer folder context menu',
        category: 'Tools',
        keywords: ['explorer', 'context', 'menu', 'right', 'click', 'folder', 'windows'],
        action: () => void window.veyl.system.registerContextMenu()
      },
      {
        id: 'unregister-explorer-menu',
        title: 'Remove "Open in Veyl Terminal" from Windows Right-Click Menu',
        description: 'Unregister Veyl from Windows File Explorer folder context menu',
        category: 'Tools',
        keywords: ['explorer', 'context', 'menu', 'remove', 'unregister', 'windows'],
        action: () => void window.veyl.system.unregisterContextMenu()
      }
    )

    for (const theme of THEME_LIST) {
      list.push({
        id: `theme-${theme.id}`,
        title: `Change Theme: ${theme.name}`,
        description: theme.description,
        category: 'Themes',
        keywords: ['theme', 'color', 'dark', 'light', theme.name.toLowerCase()],
        action: () => void setTheme(theme.id)
      })
    }

    return list
  }, [
    settings,
    profiles,
    activeTab,
    focusMode,
    aiPanelOpen,
    createTab,
    closeTab,
    duplicateTab,
    splitPane,
    closePane,
    focusAdjacentPane,
    setSettingsModalOpen,
    setSnippetsModalOpen,
    setAiPanelOpen,
    setFocusMode,
    togglePaneSearch,
    updateSettings,
    setTheme
  ])

  const filtered = useMemo(
    () => filterPaletteCommands(commands, query, recentCommandIds),
    [commands, query, recentCommandIds]
  )

  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      })
    }
  }, [open])

  if (!open) return null

  const closePalette = (): void => {
    setQuery('')
    setSelectedIndex(0)
    setOpen(false)
  }

  const executeItem = (item: PaletteCommandItem): void => {
    recordRecentCommand(item.id)
    closePalette()
    item.action()
  }

  const getCategoryIcon = (item: PaletteCommandItem): React.ReactNode => {
    if (item.id.startsWith('theme-')) return <Palette size={14} className="text-[var(--veyl-accent)]" />
    if (item.id.includes('split')) return <Columns2 size={14} className="text-sky-400" />
    if (item.id.includes('horizontal')) return <Rows2 size={14} className="text-sky-400" />
    if (item.id.includes('zoom-in')) return <ZoomIn size={14} className="text-emerald-400" />
    if (item.id.includes('zoom-out')) return <ZoomOut size={14} className="text-emerald-400" />
    if (item.id.includes('zoom-reset')) return <RotateCcw size={14} className="text-emerald-400" />
    if (item.id.includes('snippets')) return <Bookmark size={14} className="text-amber-400" />
    if (item.id.includes('ai')) return <Sparkles size={14} className="text-[var(--veyl-accent)]" />
    if (item.id.includes('settings')) return <Settings size={14} className="text-[var(--veyl-text-secondary)]" />
    if (item.id.includes('clear')) return <Trash2 size={14} className="text-rose-400" />
    if (item.id.includes('duplicate')) return <Copy size={14} className="text-sky-400" />
    if (item.id.includes('focus-mode')) return <Maximize2 size={14} className="text-amber-400" />
    if (item.id.includes('status-bar')) return <Layout size={14} className="text-sky-400" />
    if (item.id.startsWith('new-')) return <Plus size={14} className="text-[var(--veyl-accent)]" />
    return <Terminal size={14} className="text-[var(--veyl-text-secondary)]" />
  }

  return (
    <div
      data-testid="command-palette-backdrop"
      onMouseDown={() => setOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/60 backdrop-blur-[2px]"
    >
      <div
        data-testid="command-palette-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setSelectedIndex((prev) =>
              filtered.length > 0 ? (prev + 1) % filtered.length : 0
            )
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setSelectedIndex((prev) =>
              filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
            )
          } else if (e.key === 'Enter') {
            e.preventDefault()
            const chosen = filtered[selectedIndex]
            if (chosen) executeItem(chosen)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            setOpen(false)
          }
        }}
        className="w-full max-w-xl rounded-xl bg-[var(--veyl-surface-primary)] border border-[var(--veyl-border)] shadow-2xl overflow-hidden flex flex-col max-h-[440px]"
      >
        {/* Search Input Bar */}
        <div className="px-4 py-3 flex items-center gap-3 border-b border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/50">
          <Search size={16} className="text-[var(--veyl-accent)] shrink-0" />
          <input
            ref={inputRef}
            data-testid="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            placeholder="Type a command or search actions…"
            className="flex-1 bg-transparent text-sm text-[var(--veyl-text-primary)] placeholder-[var(--veyl-text-muted)] outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--veyl-text-muted)]">
              No matching commands found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex
              const isRecent = !query.trim() && recentCommandIds.includes(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`palette-item-${item.id}`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={`w-full px-3 py-2 rounded-lg flex items-center justify-between text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-primary)]'
                      : 'text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-secondary)]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-6 h-6 rounded-md bg-[var(--veyl-surface-secondary)] flex items-center justify-center shrink-0 border border-[var(--veyl-border)]/60">
                      {getCategoryIcon(item)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[var(--veyl-text-primary)] truncate">
                          {item.title}
                        </span>
                        {isRecent && (
                          <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.2 rounded bg-[var(--veyl-accent)]/15 text-[var(--veyl-accent)]">
                            Recent
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--veyl-text-muted)] truncate">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <span className="text-[10px] text-[var(--veyl-text-muted)]">
                      {item.category}
                    </span>
                    {item.shortcut && (
                      <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-[var(--veyl-text-secondary)]">
                        {item.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 border-t border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/30 flex items-center justify-between text-[11px] text-[var(--veyl-text-muted)]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Execute</span>
            <span>ESC Dismiss</span>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="hover:text-[var(--veyl-text-primary)] flex items-center gap-1 cursor-pointer"
          >
            <X size={11} />
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>
  )
}
