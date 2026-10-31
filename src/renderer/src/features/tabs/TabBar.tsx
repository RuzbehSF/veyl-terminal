import React, { useState, useEffect, useRef, useLayoutEffect } from 'react'
import {
  Plus,
  ChevronDown,
  X,
  Columns2,
  Rows2,
  Command,
  Settings,
  Minus,
  Square,
  Copy,
  Edit3,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Minimize2
} from 'lucide-react'
import { useAppStore } from '../../stores/useAppStore'
import { VeylLogo } from '../../components/VeylLogo'
import { ShellIcon } from '../../components/ShellIcon'
import { ServerIcon } from '../ssh/SshSettings'

export const TabBar: React.FC = () => {
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const profiles = useAppStore((s) => s.profiles)
  const settings = useAppStore((s) => s.settings)
  const focusMode = useAppStore((s) => s.focusMode)
  const aiPanelOpen = useAppStore((s) => s.aiPanelOpen)

  const createTab = useAppStore((s) => s.createTab)
  const closeTab = useAppStore((s) => s.closeTab)
  const duplicateTab = useAppStore((s) => s.duplicateTab)
  const renameTab = useAppStore((s) => s.renameTab)
  const reorderTabs = useAppStore((s) => s.reorderTabs)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const splitPane = useAppStore((s) => s.splitPane)
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen)
  const setSettingsModalOpen = useAppStore((s) => s.setSettingsModalOpen)
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen)
  const setFocusMode = useAppStore((s) => s.setFocusMode)

  const [isMaximized, setIsMaximized] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [renamingTabId, setRenamingTabId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [draggedTabIndex, setDraggedTabIndex] = useState<number | null>(null)
  const [contextMenu, setContextMenu] = useState<{
    tabId: string
    index: number
    x: number
    y: number
  } | null>(null)

  const profileMenuRef = useRef<HTMLDivElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const [profilePosition, setProfilePosition] = useState({ x: 0, y: 0 })

  useLayoutEffect(() => {
    const el = popupRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.left = `${Math.max(4, Math.min(rect.left, window.innerWidth - rect.width - 4))}px`
    el.style.top = `${Math.max(4, Math.min(rect.top, window.innerHeight - rect.height - 4))}px`
  }, [contextMenu, profileMenuOpen])
  const renameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void window.veyl.window.isMaximized().then(setIsMaximized).catch(() => {})
    const unsubscribe = window.veyl.window.onMaximizedChange(setIsMaximized)
    return unsubscribe
  }, [])

  useEffect(() => {
    if (renamingTabId && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [renamingTabId])

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent): void => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false)
      }
      setContextMenu(null)
    }
    window.addEventListener('mousedown', handleOutsideClick)
    return () => window.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  useEffect(() => {
    const close = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') { setProfileMenuOpen(false); setContextMenu(null) }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [])

  const startRename = (tabId: string, currentLabel: string): void => {
    setRenamingTabId(tabId)
    setRenameDraft(currentLabel)
    setContextMenu(null)
  }

  const commitRename = (): void => {
    if (renamingTabId) {
      renameTab(renamingTabId, renameDraft)
      setRenamingTabId(null)
    }
  }

  const isCompact = settings.uiDensity === 'compact'

  return (
    <header
      data-testid="title-tab-bar"
      className={`w-full flex items-center justify-between bg-[var(--veyl-surface-primary)] border-b border-[var(--veyl-border)] select-none shrink-0 app-drag-region ${
        isCompact ? 'h-8' : 'h-9'
      }`}
    >
      {/* Left Brand + Tabs */}
      <div className="flex items-center h-full min-w-0 flex-1 overflow-hidden">
        {/* Brand Badge */}
        <div className="flex items-center gap-2 px-3 h-full shrink-0 border-r border-[var(--veyl-border)]/60">
          <VeylLogo size={17} accentColor={settings.accentColor} />
          <span className="text-xs font-semibold tracking-tight text-[var(--veyl-text-primary)]">
            Veyl
          </span>
        </div>

        {/* Scrollable Tab Strip */}
        <div
          role="tablist"
          aria-label="Terminal Tabs"
          className="flex items-center h-full overflow-x-auto no-scrollbar app-no-drag px-1 gap-0.5"
        >
          {tabs.map((tab, index) => {
            const isActive = tab.id === activeTabId
            const profile = profiles.find((p) => p.id === tab.profileId)
            const server = settings.sshServers.find((s) => s.id === tab.profileId)
            const displayTitle = tab.customTitle || tab.title

            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                data-testid={`terminal-tab-${index}`}
                draggable={renamingTabId !== tab.id}
                onDragStart={() => setDraggedTabIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedTabIndex !== null && draggedTabIndex !== index) {
                    reorderTabs(draggedTabIndex, index)
                  }
                  setDraggedTabIndex(null)
                }}
                onClick={() => setActiveTab(tab.id)}
                onDoubleClick={() => startRename(tab.id, displayTitle)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setProfileMenuOpen(false)
                  setContextMenu({
                    tabId: tab.id,
                    index,
                    x: e.clientX,
                    y: e.clientY
                  })
                }}
                className={`group relative flex items-center gap-2 px-2.5 h-[calc(100%-5px)] rounded-md text-xs transition-colors cursor-pointer min-w-[110px] max-w-[200px] shrink-0 ${
                  isActive
                    ? 'bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] font-medium shadow-xs border border-[var(--veyl-border)]'
                    : 'text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-secondary)]/50 hover:text-[var(--veyl-text-primary)] border border-transparent'
                }`}
              >
                {/* Active Top Accent Bar */}
                {isActive && (
                  <span
                    className="absolute top-0 left-2.5 right-2.5 h-[1.5px] rounded-full"
                    style={{ backgroundColor: server?.color ?? settings.accentColor }}
                  />
                )}

                {server ? <ServerIcon server={server} size={13} /> : <ShellIcon kind={profile?.kind ?? 'pwsh'} size={13} className="shrink-0" />}

                {renamingTabId === tab.id ? (
                  <input
                    ref={renameInputRef}
                    data-testid="tab-rename-input"
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={commitRename}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename()
                      if (e.key === 'Escape') setRenamingTabId(null)
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full bg-[var(--veyl-app-bg)] text-[var(--veyl-text-primary)] text-xs px-1 py-0.5 rounded border border-[var(--veyl-accent)] outline-none"
                  />
                ) : (
                  <span className="truncate flex-1 text-[11.5px] leading-none">{displayTitle}</span>
                )}

                <button
                  type="button"
                  data-testid={`close-tab-${index}`}
                  aria-label={`Close ${displayTitle}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    closeTab(tab.id)
                  }}
                  className={`p-0.5 rounded hover:bg-[var(--veyl-surface-elevated)] hover:text-[var(--veyl-text-primary)] transition-opacity cursor-pointer ${
                    isActive || tabs.length > 1
                      ? 'opacity-70 group-hover:opacity-100'
                      : 'opacity-0 group-hover:opacity-100'
                  }`}
                >
                  <X size={11} />
                </button>
              </div>
            )
          })}

          {/* New Tab + Profile Selector */}
          <div ref={profileMenuRef} className="relative flex items-center ml-1 shrink-0">
            <button
              type="button"
              data-testid="new-tab-button"
              aria-label="New Tab"
              onClick={() => createTab()}
              title={`New Tab (${settings.shortcuts.newTab})`}
              className="h-6 px-1.5 flex items-center justify-center rounded-l text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] transition-colors cursor-pointer"
            >
              <Plus size={14} />
            </button>
            <button
              type="button"
              data-testid="profile-dropdown-button"
              aria-label="Select Shell Profile"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                setContextMenu(null)
                setProfilePosition({ x: rect.left, y: rect.bottom + 4 })
                setProfileMenuOpen((v) => !v)
              }}
              aria-expanded={profileMenuOpen}
              title="Choose Shell Profile"
              className="h-6 px-1 flex items-center justify-center rounded-r text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] transition-colors border-l border-[var(--veyl-border)]/50 cursor-pointer"
            >
              <ChevronDown size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Profile Selector Dropdown Portal-like Menu */}
      {profileMenuOpen && (
        <div
          ref={popupRef}
          style={{ left: profilePosition.x, top: profilePosition.y, maxHeight: 'calc(100vh - 8px)', overflowY: 'auto' }}
          data-testid="profile-dropdown-menu"
          onMouseDown={(e) => e.stopPropagation()}
          className="fixed z-50 w-60 rounded-lg bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] shadow-xl py-1 text-xs app-no-drag"
        >
          <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--veyl-text-muted)]">
            Launch Shell Profile
          </div>
          {profiles.map((prof) => (
            <button
              key={prof.id}
              type="button"
              disabled={!prof.available}
              onClick={() => {
                createTab(prof.id)
                setProfileMenuOpen(false)
              }}
              className={`w-full px-3 py-1.5 flex items-center justify-between text-left transition-colors ${
                prof.available
                  ? 'hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer'
                  : 'opacity-40 cursor-not-allowed text-[var(--veyl-text-muted)]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {settings.sshServers.find((s) => s.id === prof.id) ? (
                  <ServerIcon server={settings.sshServers.find((s) => s.id === prof.id)!} size={13} />
                ) : <ShellIcon kind={prof.kind} size={13} />}
                <span className="truncate">{prof.name}</span>
              </div>
              {prof.id === settings.defaultProfileId && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--veyl-surface-primary)] text-[var(--veyl-accent)]">
                  Default
                </span>
              )}
            </button>
          ))}
          <div className="my-1 border-t border-[var(--veyl-border)]" />
          <button type="button" onClick={() => { setProfileMenuOpen(false); setSettingsModalOpen(true, 'ssh') }} className="w-full px-3 py-1.5 text-left text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer">Manage SSH Servers…</button>
          <button
            type="button"
            onClick={() => {
              setProfileMenuOpen(false)
              setSettingsModalOpen(true, 'profiles')
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 text-left text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer"
          >
            <Settings size={12} />
            <span>Configure Shell Profiles…</span>
          </button>
        </div>
      )}

      {/* Tab Context Menu */}
      {contextMenu && (
        <div
          ref={popupRef}
          data-testid="tab-context-menu"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-48 rounded-lg bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] shadow-xl py-1 text-xs app-no-drag"
        >
          <button
            type="button"
            onClick={() => {
              const target = tabs.find((t) => t.id === contextMenu.tabId)
              if (target) startRename(target.id, target.customTitle || target.title)
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <Edit3 size={12} />
            <span>Rename Tab</span>
          </button>
          <button
            type="button"
            onClick={() => {
              duplicateTab(contextMenu.tabId)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <Copy size={12} />
            <span>Duplicate Tab</span>
          </button>
          <div className="my-1 border-t border-[var(--veyl-border)]" />
          <button
            type="button"
            disabled={contextMenu.index <= 0}
            onClick={() => {
              reorderTabs(contextMenu.index, contextMenu.index - 1)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--veyl-surface-secondary)] disabled:opacity-40 text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <ArrowLeft size={12} />
            <span>Move Tab Left</span>
          </button>
          <button
            type="button"
            disabled={contextMenu.index >= tabs.length - 1}
            onClick={() => {
              reorderTabs(contextMenu.index, contextMenu.index + 1)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--veyl-surface-secondary)] disabled:opacity-40 text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <ArrowRight size={12} />
            <span>Move Tab Right</span>
          </button>
          <div className="my-1 border-t border-[var(--veyl-border)]" />
          <button
            type="button"
            onClick={() => {
              closeTab(contextMenu.tabId)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--veyl-error)]/15 text-[var(--veyl-error)] cursor-pointer"
          >
            <X size={12} />
            <span>Close Tab</span>
          </button>
        </div>
      )}

      {/* Right Toolbar & Window Controls */}
      <div className="flex items-center h-full shrink-0 app-no-drag">
        <div className="flex items-center gap-0.5 px-2 border-r border-[var(--veyl-border)]/60">
          {focusMode && (
            <button
              type="button"
              onClick={() => setFocusMode(false)}
              title={`Exit Focus Mode (${settings.shortcuts.toggleFocusMode})`}
              className="h-6 px-2 flex items-center gap-1 rounded text-[11px] bg-[var(--veyl-accent)]/15 text-[var(--veyl-accent)] hover:bg-[var(--veyl-accent)]/25 transition-colors cursor-pointer mr-1"
            >
              <Minimize2 size={11} />
              <span>Focus</span>
            </button>
          )}

          <button
            type="button"
            data-testid="split-vertical-button"
            aria-label="Split Vertically"
            onClick={() => splitPane('vertical')}
            title={`Split Pane Vertically (${settings.shortcuts.splitVertical})`}
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] transition-colors cursor-pointer"
          >
            <Columns2 size={13} />
          </button>

          <button
            type="button"
            data-testid="split-horizontal-button"
            aria-label="Split Horizontally"
            onClick={() => splitPane('horizontal')}
            title={`Split Pane Horizontally (${settings.shortcuts.splitHorizontal})`}
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] transition-colors cursor-pointer"
          >
            <Rows2 size={13} />
          </button>

          <button
            type="button"
            data-testid="command-palette-button"
            aria-label="Command Palette"
            onClick={() => setCommandPaletteOpen(true)}
            title={`Command Palette (${settings.shortcuts.commandPalette})`}
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] transition-colors cursor-pointer"
          >
            <Command size={13} />
          </button>

          <button
            type="button"
            data-testid="ai-toggle-button"
            aria-label="AI Assistant"
            onClick={() => setAiPanelOpen(!aiPanelOpen)}
            title={`Toggle AI Assistant (${settings.shortcuts.toggleAiPanel})`}
            className={`w-6 h-6 flex items-center justify-center rounded transition-colors cursor-pointer ${
              aiPanelOpen
                ? 'text-[var(--veyl-accent)] bg-[var(--veyl-surface-secondary)]'
                : 'text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)]'
            }`}
          >
            <Sparkles size={13} />
          </button>

          <button
            type="button"
            data-testid="settings-button"
            aria-label="Settings"
            onClick={() => setSettingsModalOpen(true)}
            title={`Settings (${settings.shortcuts.openSettings})`}
            className="w-6 h-6 flex items-center justify-center rounded text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] transition-colors cursor-pointer"
          >
            <Settings size={13} />
          </button>
        </div>

        {/* Native-feeling Windows Caption Controls */}
        <div className="flex items-center h-full">
          <button
            type="button"
            data-testid="window-minimize"
            aria-label="Minimize Window"
            onClick={() => void window.veyl.window.minimize()}
            className="w-11 h-full flex items-center justify-center text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-secondary)] hover:text-[var(--veyl-text-primary)] transition-colors cursor-pointer"
          >
            <Minus size={14} />
          </button>
          <button
            type="button"
            data-testid="window-maximize"
            aria-label={isMaximized ? 'Restore Window' : 'Maximize Window'}
            onClick={() => void window.veyl.window.maximizeOrRestore().then(setIsMaximized)}
            className="w-11 h-full flex items-center justify-center text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-secondary)] hover:text-[var(--veyl-text-primary)] transition-colors cursor-pointer"
          >
            <Square size={12} />
          </button>
          <button
            type="button"
            data-testid="window-close"
            aria-label="Close Window"
            onClick={() => void window.veyl.window.close()}
            className="w-11 h-full flex items-center justify-center text-[var(--veyl-text-secondary)] hover:bg-[#E81123] hover:text-white transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  )
}
