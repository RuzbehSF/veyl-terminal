import React from 'react'
import {
  Folder,
  GitBranch,
  Maximize2,
  Palette,
  Sparkles,
  Bookmark,
  Columns2
} from 'lucide-react'
import { useAppStore } from '../stores/useAppStore'
import { findPaneById, collectLeafPanes } from '../utils/splitTree'
import { BUILT_IN_THEMES } from '@shared/themes/themes'
import { ShellIcon } from './ShellIcon'
import { ServerIcon } from '../features/ssh/SshSettings'

export const StatusBar: React.FC = () => {
  const settings = useAppStore((s) => s.settings)
  const focusMode = useAppStore((s) => s.focusMode)
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const profiles = useAppStore((s) => s.profiles)
  const paneDimensions = useAppStore((s) => s.paneDimensions)
  const paneGitContext = useAppStore((s) => s.paneGitContext)
  const paneProcessStatus = useAppStore((s) => s.paneProcessStatus)
  const setSettingsModalOpen = useAppStore((s) => s.setSettingsModalOpen)
  const setSnippetsModalOpen = useAppStore((s) => s.setSnippetsModalOpen)
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen)
  const aiPanelOpen = useAppStore((s) => s.aiPanelOpen)
  const setFocusMode = useAppStore((s) => s.setFocusMode)

  if (!settings.statusBarVisible || focusMode) {
    return null
  }

  const activeTab = tabs.find((t) => t.id === activeTabId)
  const activeLeaf = activeTab ? findPaneById(activeTab.root, activeTab.activePaneId) : null
  const paneCount = activeTab ? collectLeafPanes(activeTab.root).length : 1
  const activeProfile = profiles.find(
    (p) => p.id === (activeLeaf?.profileId ?? activeTab?.profileId)
  )

  const paneId = activeLeaf?.id ?? ''
  const server = settings.sshServers.find((s) => s.id === activeLeaf?.profileId)
  const dims = paneDimensions[paneId]
  const gitInfo = paneGitContext[paneId]
  const procStatus = paneProcessStatus[paneId] ?? 'running'
  const currentTheme = BUILT_IN_THEMES[settings.theme] ?? BUILT_IN_THEMES['veyl-dark']

  const cwdDisplay = activeLeaf?.cwd
    ? activeLeaf.cwd.length > 48
      ? `…${activeLeaf.cwd.slice(-46)}`
      : activeLeaf.cwd
    : '~'

  return (
    <footer
      data-testid="status-bar"
      className="h-6 px-3 flex items-center justify-between text-[11px] bg-[var(--veyl-surface-primary)] border-t border-[var(--veyl-border)] text-[var(--veyl-text-secondary)] select-none shrink-0"
    >
      {/* Left Context Group */}
      <div className="flex items-center gap-3 min-w-0 overflow-hidden">
        <div className="flex items-center gap-1.5 font-medium text-[var(--veyl-text-primary)] shrink-0">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              procStatus === 'running'
                ? 'bg-[var(--veyl-success)]'
                : procStatus === 'exited'
                  ? 'bg-[var(--veyl-warning)]'
                  : 'bg-[var(--veyl-error)]'
            }`}
            title={`Session status: ${procStatus}`}
          />
          {server ? <ServerIcon server={server} size={12} /> : <ShellIcon kind={activeProfile?.kind ?? 'pwsh'} size={12} />}
          <span>{activeProfile?.name ?? 'Shell'}</span>
        </div>

        <span className="text-[var(--veyl-border)]">|</span>

        <div
          className="flex items-center gap-1.5 truncate max-w-[320px]"
          title={activeLeaf?.cwd || 'Working directory'}
        >
          <Folder size={12} className="text-[var(--veyl-text-muted)] shrink-0" />
          <span className="truncate font-mono text-[10.5px]">{cwdDisplay}</span>
        </div>

        {gitInfo?.isRepo && gitInfo.branch && (
          <>
            <span className="text-[var(--veyl-border)]">|</span>
            <div
              data-testid="status-git-branch"
              className="flex items-center gap-1 text-[var(--veyl-text-primary)] shrink-0"
              title={`Git branch: ${gitInfo.branch}${gitInfo.isDirty ? ' (modified)' : ' (clean)'}`}
            >
              <GitBranch size={12} className="text-[var(--veyl-accent)]" />
              <span className="font-mono text-[10.5px]">{gitInfo.branch}</span>
              {gitInfo.isDirty && (
                <span className="text-[var(--veyl-warning)] font-bold" title="Uncommitted changes">
                  ●
                </span>
              )}
            </div>
          </>
        )}
      </div>

      {/* Right Status & Quick Actions Group */}
      <div className="flex items-center gap-2 shrink-0">
        {paneCount > 1 && (
          <div className="flex items-center gap-1 text-[var(--veyl-text-muted)]" title="Active split panes in tab">
            <Columns2 size={11} />
            <span>{paneCount} panes</span>
          </div>
        )}

        {dims && (
          <span
            data-testid="status-dimensions"
            className="font-mono text-[10.5px] text-[var(--veyl-text-muted)]"
            title="Terminal geometry (columns × rows)"
          >
            {dims.cols}×{dims.rows}
          </span>
        )}

        <button
          type="button"
          onClick={() => setSnippetsModalOpen(true)}
          className="flex items-center gap-1 hover:text-[var(--veyl-text-primary)] transition-colors cursor-pointer"
          title={`Open Saved Snippets (${settings.shortcuts.openSnippets})`}
        >
          <Bookmark size={11} />
          <span className="hidden min-[900px]:inline">Snippets</span>
        </button>

        <button
          type="button"
          onClick={() => setSettingsModalOpen(true, 'appearance')}
          className="flex items-center gap-1 hover:text-[var(--veyl-text-primary)] transition-colors cursor-pointer"
          title="Theme & Appearance Settings"
        >
          <Palette size={11} className="text-[var(--veyl-accent)]" />
          <span className="hidden min-[900px]:inline">{currentTheme.name}</span>
        </button>

        <button
          type="button"
          onClick={() => setAiPanelOpen(!aiPanelOpen)}
          className={`flex items-center gap-1 transition-colors cursor-pointer ${
            aiPanelOpen
              ? 'text-[var(--veyl-accent)] font-medium'
              : 'hover:text-[var(--veyl-text-primary)]'
          }`}
          title={`Toggle Optional AI Assistant (${settings.shortcuts.toggleAiPanel})`}
        >
          <Sparkles size={11} />
          <span>AI</span>
        </button>

        <button
          type="button"
          onClick={() => setFocusMode(true)}
          className="flex items-center gap-1 hover:text-[var(--veyl-text-primary)] transition-colors cursor-pointer"
          aria-label="Enter Focus Mode"
          title={`Enter Focus Mode (${settings.shortcuts.toggleFocusMode})`}
        >
          <Maximize2 size={11} />
        </button>
      </div>
    </footer>
  )
}
