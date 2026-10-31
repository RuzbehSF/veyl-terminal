import React, { useEffect } from 'react'
import { X, Sparkles } from 'lucide-react'
import { resolveTheme } from '@shared/themes/themes'
import { eventToShortcutString, normalizeKeyCombo } from '@shared/shortcuts/defaults'
import type { ShortcutActionId } from '@shared/types'
import { useAppStore } from '../stores/useAppStore'
import { collectLeafPanes } from '../utils/splitTree'
import {
  clearPaneTerminal,
  getTerminalHandleBySession
} from '../utils/terminalRegistry'
import { TabBar } from '../features/tabs/TabBar'
import { SplitContainer } from '../features/splits/SplitContainer'
import { StatusBar } from '../components/StatusBar'
import { CommandPalette } from '../features/command-palette/CommandPalette'
import { SettingsModal } from '../features/settings/SettingsModal'
import { SnippetsModal } from '../features/snippets/SnippetsModal'
import { AiPanel } from '../features/ai/AiPanel'

export const App: React.FC = () => {
  const initialized = useAppStore((s) => s.initialized)
  const settings = useAppStore((s) => s.settings)
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const initializeApp = useAppStore((s) => s.initializeApp)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const setPaneProcessStatus = useAppStore((s) => s.setPaneProcessStatus)

  // Initialize application state on mount
  useEffect(() => {
    void initializeApp()
  }, [initializeApp])

  // Listen for directories opened via Windows Explorer "Open in Veyl Terminal" right-click menu
  useEffect(() => {
    const unsubOpenDir = window.veyl.system.onOpenDirectory((cwd) => {
      const folderLabel = cwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || cwd
      useAppStore.getState().createTab(undefined, cwd, folderLabel)
    })
    return unsubOpenDir
  }, [])

  // Global PTY stream subscription -> routes output directly to xterm.js instances
  useEffect(() => {
    const unsubData = window.veyl.pty.onData(({ sessionId, data }) => {
      const handle = getTerminalHandleBySession(sessionId)
      if (handle) {
        handle.terminal.write(data)
      }
    })

    const unsubExit = window.veyl.pty.onExit(({ sessionId, exitCode }) => {
      const handle = getTerminalHandleBySession(sessionId)
      if (handle) {
        setPaneProcessStatus(handle.paneId, 'exited')
        handle.terminal.writeln(
          `\r\n\x1b[90m[Process exited with code ${exitCode}]\x1b[0m`
        )
      }
    })

    return () => {
      unsubData()
      unsubExit()
    }
  }, [setPaneProcessStatus])

  // Apply active theme tokens to document root
  useEffect(() => {
    const resolved = resolveTheme(settings.theme, settings.accentColor)
    const root = document.documentElement

    root.style.setProperty('--veyl-app-bg', resolved.ui.appBackground)
    root.style.setProperty('--veyl-surface-primary', resolved.ui.primarySurface)
    root.style.setProperty('--veyl-surface-secondary', resolved.ui.secondarySurface)
    root.style.setProperty('--veyl-surface-elevated', resolved.ui.elevatedSurface)
    root.style.setProperty('--veyl-text-primary', resolved.ui.primaryText)
    root.style.setProperty('--veyl-text-secondary', resolved.ui.secondaryText)
    root.style.setProperty('--veyl-text-muted', resolved.ui.mutedText)
    root.style.setProperty('--veyl-accent', resolved.ui.accent)
    root.style.setProperty('--veyl-accent-hover', resolved.ui.accentHover)
    root.style.setProperty('--veyl-border', resolved.ui.border)
    root.style.setProperty('--veyl-success', resolved.ui.success)
    root.style.setProperty('--veyl-warning', resolved.ui.warning)
    root.style.setProperty('--veyl-error', resolved.ui.error)
    root.style.setProperty('--veyl-terminal-bg', resolved.terminal.background)

    if (resolved.isDark) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [settings.theme, settings.accentColor])

  useEffect(() => {
    document.documentElement.classList.toggle('veyl-reduced-motion', settings.reducedMotion || !settings.animationsEnabled)
  }, [settings.reducedMotion, settings.animationsEnabled])

  // Global keyboard shortcut dispatcher
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      const combo = eventToShortcutString(e)
      if (!combo) return

      const state = useAppStore.getState()
      if (state.settingsModalOpen || state.snippetsModalOpen || state.commandPaletteOpen) return
      const shortcuts = state.settings.shortcuts

      let matchedAction: ShortcutActionId | null = null
      for (const [actionId, rawKeys] of Object.entries(shortcuts) as Array<
        [ShortcutActionId, string]
      >) {
        if (rawKeys && normalizeKeyCombo(rawKeys) === combo) {
          matchedAction = actionId
          break
        }
      }

      if (!matchedAction) return

      e.preventDefault()
      e.stopPropagation()

      const activeTab = state.tabs.find((t) => t.id === state.activeTabId)

      switch (matchedAction) {
        case 'newTab':
          state.createTab()
          break
        case 'closeTab':
          if (activeTab) state.closeTab(activeTab.id)
          break
        case 'nextTab':
          state.cycleTab(1)
          break
        case 'prevTab':
          state.cycleTab(-1)
          break
        case 'splitVertical':
          state.splitPane('vertical')
          break
        case 'splitHorizontal':
          state.splitPane('horizontal')
          break
        case 'closePane':
          state.closePane()
          break
        case 'commandPalette':
          state.setCommandPaletteOpen(!state.commandPaletteOpen)
          break
        case 'terminalSearch':
          state.togglePaneSearch()
          break
        case 'openSettings':
          state.setSettingsModalOpen(!state.settingsModalOpen)
          break
        case 'zoomIn':
          void state.updateSettings({
            fontSize: Math.min(32, state.settings.fontSize + 1)
          })
          break
        case 'zoomOut':
          void state.updateSettings({
            fontSize: Math.max(10, state.settings.fontSize - 1)
          })
          break
        case 'zoomReset':
          void state.updateSettings({ fontSize: 14 })
          break
        case 'toggleFullscreen':
          void window.veyl.window.toggleFullscreen()
          break
        case 'toggleFocusMode':
          state.setFocusMode(!state.focusMode)
          break
        case 'openSnippets':
          state.setSnippetsModalOpen(!state.snippetsModalOpen)
          break
        case 'toggleAiPanel':
          state.setAiPanelOpen(!state.aiPanelOpen)
          break
        case 'clearTerminal':
          if (activeTab) clearPaneTerminal(activeTab.activePaneId)
          break
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  if (!initialized) {
    return (
      <div className="w-screen h-screen flex items-center justify-center bg-[var(--veyl-app-bg)] text-[var(--veyl-text-secondary)] text-xs">
        Initializing Veyl Terminal…
      </div>
    )
  }

  return (
    <div
      data-testid="veyl-app-root"
      className="w-screen h-screen flex flex-col overflow-hidden bg-[var(--veyl-app-bg)] text-[var(--veyl-text-primary)]"
    >
      {/* Top Custom Window Title Bar & Tab Strip */}
      <TabBar />

      {/* Main Workspace Container (Terminal Tabs + Optional Right AI Panel) */}
      <main className="flex-1 flex min-h-0 min-w-0 relative overflow-hidden">
        <div className="flex-1 relative min-w-0 min-h-0 overflow-hidden">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId
            const paneCount = collectLeafPanes(tab.root).length
            return (
              <div
                key={tab.id}
                data-testid={`tab-panel-${tab.id}`}
                aria-hidden={!isActive}
                className={`w-full h-full ${
                  isActive
                    ? 'relative z-10 visible opacity-100'
                    : 'absolute inset-0 z-0 invisible opacity-0 pointer-events-none'
                }`}
              >
                <SplitContainer
                  tabId={tab.id}
                  node={tab.root}
                  activePaneId={tab.activePaneId}
                  isActiveTab={isActive}
                  totalPanesInTab={paneCount}
                />
              </div>
            )
          })}

          {/* Subtle First-Launch Onboarding Hint Pill */}
          {!settings.dismissedOnboardingHint && (
            <div
              data-testid="onboarding-hint"
              className="absolute bottom-3 right-4 max-w-[calc(100%-2rem)] z-20 flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[var(--veyl-surface-elevated)]/95 border border-[var(--veyl-border)] shadow-lg text-[11px] text-[var(--veyl-text-secondary)]"
            >
              <Sparkles size={12} className="text-[var(--veyl-accent)] shrink-0" />
              <span>
                <kbd className="font-mono text-[var(--veyl-text-primary)]">{settings.shortcuts.commandPalette}</kbd>{' '}
                Command Palette •{' '}
                <kbd className="font-mono text-[var(--veyl-text-primary)]">{settings.shortcuts.splitVertical}</kbd> Split
                Pane • <kbd className="font-mono text-[var(--veyl-text-primary)]">{settings.shortcuts.openSettings}</kbd>{' '}
                Settings
              </span>
              <button
                type="button"
                data-testid="dismiss-onboarding-button"
                aria-label="Dismiss Onboarding Hint"
                onClick={() => void updateSettings({ dismissedOnboardingHint: true })}
                className="p-0.5 rounded-full hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          )}
        </div>

        {/* Optional Right-Side AI Assistant Panel */}
        <AiPanel />
      </main>

      {/* Bottom Developer Context Status Bar */}
      <StatusBar />

      {/* Modal Overlays */}
      <CommandPalette />
      <SettingsModal />
      <SnippetsModal />
    </div>
  )
}
