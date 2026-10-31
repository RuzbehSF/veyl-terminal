import React, { useEffect, useRef, useState, useCallback, useLayoutEffect } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { WebLinksAddon } from '@xterm/addon-web-links'
import { WebglAddon } from '@xterm/addon-webgl'
import { LigaturesAddon } from '@xterm/addon-ligatures'
import {
  Search,
  ChevronUp,
  ChevronDown,
  X,
  Copy,
  ClipboardPaste,
  Trash2,
  Columns2,
  Rows2,
  Sparkles,
  RotateCcw
} from 'lucide-react'
import type { PaneLeafNode } from '@shared/types'
import { resolveTheme } from '@shared/themes/themes'
import { eventToShortcutString, normalizeKeyCombo } from '@shared/shortcuts/defaults'
import { useAppStore } from '../../stores/useAppStore'
import {
  bindSessionToPaneHandle,
  clearSearchInPane,
  findInPaneTerminal,
  registerTerminalHandle,
  unregisterTerminalHandle
} from '../../utils/terminalRegistry'
import { ShellIcon } from '../../components/ShellIcon'

interface TerminalPaneProps {
  tabId: string
  pane: PaneLeafNode
  isActiveTab: boolean
  isFocusedPane: boolean
  totalPanesInTab: number
}

export const TerminalPane: React.FC<TerminalPaneProps> = ({
  tabId,
  pane,
  isActiveTab,
  isFocusedPane,
  totalPanesInTab
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const xtermHostRef = useRef<HTMLDivElement>(null)
  const termRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const sessionIdRef = useRef<string | null>(pane.sessionId)
  const spawnStartedRef = useRef(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const settings = useAppStore((s) => s.settings)
  const profiles = useAppStore((s) => s.profiles)
  const searchOpen = useAppStore((s) => Boolean(s.searchOpenByPane[pane.id]))
  const setActivePane = useAppStore((s) => s.setActivePane)
  const bindPaneSession = useAppStore((s) => s.bindPaneSession)
  const updatePaneCwd = useAppStore((s) => s.updatePaneCwd)
  const setPaneDimensions = useAppStore((s) => s.setPaneDimensions)
  const setPaneProcessStatus = useAppStore((s) => s.setPaneProcessStatus)
  const togglePaneSearch = useAppStore((s) => s.togglePaneSearch)
  const splitPane = useAppStore((s) => s.splitPane)
  const closePane = useAppStore((s) => s.closePane)
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen)
  const sendAiQuery = useAppStore((s) => s.sendAiQuery)

  const menuRef = useRef<HTMLDivElement>(null)
  const [searchStatus, setSearchStatus] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [spawnError, setSpawnError] = useState<string | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)

  const profile = profiles.find((p) => p.id === pane.profileId)

  const spawnPtyForPane = useCallback(
    async (term: Terminal, fitAddon: FitAddon) => {
      setSpawnError(null)
      try {
        fitAddon.fit()
      } catch {
        // Ignore fit error when container is not yet laid out
      }
      const cols = Math.max(20, term.cols || 80)
      const rows = Math.max(6, term.rows || 24)
      setPaneDimensions(pane.id, cols, rows)

      try {
        const res = await window.veyl.pty.spawn({
          profileId: pane.profileId,
          cwd: pane.cwd || settings.defaultWorkingDirectory || undefined,
          cols,
          rows
        })
        sessionIdRef.current = res.sessionId
        bindSessionToPaneHandle(pane.id, res.sessionId)
        bindPaneSession(pane.id, res.sessionId, res.cwd)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        setSpawnError(msg)
        setPaneProcessStatus(pane.id, 'error')
        term.writeln(`\r\n\x1b[31m[Veyl Error] ${msg}\x1b[0m`)
      }
    },
    [
      pane.id,
      pane.profileId,
      pane.cwd,
      settings.defaultWorkingDirectory,
      bindPaneSession,
      setPaneDimensions,
      setPaneProcessStatus
    ]
  )

  // Mount xterm.js and initialize PTY session once per pane lifecycle
  useEffect(() => {
    const hostEl = xtermHostRef.current
    if (!hostEl) return

    const initialSettings = useAppStore.getState().settings
    const resolvedTheme = resolveTheme(initialSettings.theme, initialSettings.accentColor)

    const term = new Terminal({
      cursorBlink: initialSettings.cursorBlink,
      cursorStyle: initialSettings.cursorStyle,
      fontFamily: initialSettings.fontFamily,
      fontSize: initialSettings.fontSize,
      fontWeight: initialSettings.fontWeight,
      lineHeight: initialSettings.lineHeight,
      scrollback: initialSettings.scrollback,
      allowProposedApi: true,
      windowsPty: {
        backend: 'conpty'
      },
      theme: {
        background: resolvedTheme.terminal.background,
        foreground: resolvedTheme.terminal.foreground,
        cursor: resolvedTheme.terminal.cursor,
        cursorAccent: resolvedTheme.terminal.cursorAccent,
        selectionBackground: resolvedTheme.terminal.selectionBackground,
        ...resolvedTheme.terminal.ansi
      }
    })

    const fitAddon = new FitAddon()
    const searchAddon = new SearchAddon()
    const webLinksAddon = new WebLinksAddon((_event, uri) => {
      void window.veyl.system.openExternal(uri)
    })

    term.loadAddon(fitAddon)
    term.loadAddon(searchAddon)
    term.loadAddon(webLinksAddon)
    term.open(hostEl)

    termRef.current = term
    fitAddonRef.current = fitAddon

    registerTerminalHandle({
      paneId: pane.id,
      sessionId: sessionIdRef.current,
      terminal: term,
      fitAddon,
      searchAddon
    })

    // Custom key handler so configured app shortcuts bubble up while shell control codes go to PTY
    term.attachCustomKeyEventHandler((ev: KeyboardEvent) => {
      if (ev.type !== 'keydown') return true

      // Copy with Ctrl+Shift+C or Ctrl+C when selection is present
      if (ev.ctrlKey && !ev.altKey && !ev.metaKey && (ev.key === 'c' || ev.key === 'C')) {
        if (ev.shiftKey || term.hasSelection()) {
          const selected = term.getSelection()
          if (selected) {
            void navigator.clipboard.writeText(selected)
            if (!ev.shiftKey) {
              term.clearSelection()
            }
          }
          return false
        }
        return true
      }

      // Paste with Ctrl+Shift+V or Ctrl+V
      if (ev.ctrlKey && !ev.altKey && !ev.metaKey && (ev.key === 'v' || ev.key === 'V')) {
        ev.preventDefault()
        void navigator.clipboard
          .readText()
          .then((clipText) => {
            if (clipText) {
              term.paste(clipText)
            }
          })
          .catch(() => {})
        return false
      }

      // Check if key combination matches an application shortcut
      const combo = eventToShortcutString(ev)
      if (combo) {
        const currentShortcuts = useAppStore.getState().settings.shortcuts
        const matchesAppShortcut = Object.values(currentShortcuts).some(
          (configured) => normalizeKeyCombo(configured) === combo
        )
        if (matchesAppShortcut) {
          return false
        }
      }

      return true
    })

    // Stream user keystrokes directly to PTY
    const dataSub = term.onData((data) => {
      if (sessionIdRef.current) {
        window.veyl.pty.write(sessionIdRef.current, data)
      }
    })

    // Optional copy-on-select
    const selectionSub = term.onSelectionChange(() => {
      if (useAppStore.getState().settings.copyOnSelect && term.hasSelection()) {
        const sel = term.getSelection()
        if (sel) {
          void navigator.clipboard.writeText(sel).catch(() => {})
        }
      }
    })

    // Parse OSC 9;9 (ConEmu/Windows Terminal CWD notification) or OSC 7 when emitted by shell
    const osc9Sub = term.parser.registerOscHandler(9, (data) => {
      if (data.startsWith('9;')) {
        const reportedPath = data.slice(2).replace(/^"|"$/g, '').trim()
        if (reportedPath) {
          updatePaneCwd(pane.id, reportedPath)
        }
      }
      return false
    })

    if (!spawnStartedRef.current) {
      spawnStartedRef.current = true
      void spawnPtyForPane(term, fitAddon)
    }

    // ResizeObserver with rAF debouncing to prevent resize loops
    let rafId: number | null = null
    const resizeObserver = new ResizeObserver(() => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
      }
      rafId = requestAnimationFrame(() => {
        rafId = null
        if (!hostEl || hostEl.clientWidth < 20 || hostEl.clientHeight < 20) {
          return
        }
        try {
          fitAddon.fit()
          const nextCols = term.cols
          const nextRows = term.rows
          setPaneDimensions(pane.id, nextCols, nextRows)
          if (sessionIdRef.current) {
            window.veyl.pty.resize(sessionIdRef.current, nextCols, nextRows)
          }
        } catch {
          // Ignore transient resize errors
        }
      })
    })

    resizeObserver.observe(hostEl)

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      dataSub.dispose()
      selectionSub.dispose()
      osc9Sub.dispose()
      unregisterTerminalHandle(pane.id)
      term.dispose()
      termRef.current = null
      fitAddonRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pane.id])

  useEffect(() => {
    const term = termRef.current
    if (!term) return
    const ligatures = settings.ligatures ? new LigaturesAddon() : null
    if (ligatures) term.loadAddon(ligatures)
    let webgl: WebglAddon | null = null
    try {
      webgl = new WebglAddon()
      const renderer = webgl
      renderer.onContextLoss(() => renderer.dispose())
      term.loadAddon(renderer)
    } catch {
      webgl?.dispose()
      webgl = null
    }
    return () => {
      webgl?.dispose()
      ligatures?.dispose()
    }
  }, [pane.id, settings.ligatures])

  // Synchronize live theme, font, cursor, and scrollback settings changes immediately
  useEffect(() => {
    const term = termRef.current
    const fitAddon = fitAddonRef.current
    if (!term) return

    const resolved = resolveTheme(settings.theme, settings.accentColor)
    term.options.theme = {
      background: resolved.terminal.background,
      foreground: resolved.terminal.foreground,
      cursor: resolved.terminal.cursor,
      cursorAccent: resolved.terminal.cursorAccent,
      selectionBackground: resolved.terminal.selectionBackground,
      ...resolved.terminal.ansi
    }
    term.options.fontFamily = settings.fontFamily
    term.options.fontSize = settings.fontSize
    term.options.fontWeight = settings.fontWeight
    term.options.lineHeight = settings.lineHeight
    term.options.cursorStyle = settings.cursorStyle
    term.options.cursorBlink = settings.cursorBlink
    term.options.scrollback = settings.scrollback

    requestAnimationFrame(() => {
      try {
        fitAddon?.fit()
        if (sessionIdRef.current && term.cols && term.rows) {
          window.veyl.pty.resize(sessionIdRef.current, term.cols, term.rows)
          setPaneDimensions(pane.id, term.cols, term.rows)
        }
      } catch {
        // Ignore fit error when tab is hidden
      }
    })
  }, [
    pane.id,
    settings.theme,
    settings.accentColor,
    settings.fontFamily,
    settings.fontSize,
    settings.fontWeight,
    settings.lineHeight,
    settings.cursorStyle,
    settings.cursorBlink,
    settings.scrollback,
    settings.terminalPadding,
    setPaneDimensions
  ])

  // Re-fit and focus when switching back to this tab or pane
  useEffect(() => {
    if (isActiveTab && isFocusedPane && termRef.current && fitAddonRef.current) {
      requestAnimationFrame(() => {
        try {
          fitAddonRef.current?.fit()
          if (!searchOpen) {
            termRef.current?.focus()
          }
        } catch {
          // ignore
        }
      })
    }
  }, [isActiveTab, isFocusedPane, searchOpen])

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus()
      searchInputRef.current.select()
    } else if (!searchOpen) {
      clearSearchInPane(pane.id)
    }
  }, [searchOpen, pane.id])

  useEffect(() => {
    const closeMenu = (): void => setContextMenu(null)
    const closeOnEscape = (e: KeyboardEvent): void => { if (e.key === 'Escape') setContextMenu(null) }
    window.addEventListener('mousedown', closeMenu)
    window.addEventListener('keydown', closeOnEscape)
    return () => { window.removeEventListener('mousedown', closeMenu); window.removeEventListener('keydown', closeOnEscape) }
  }, [])

  useLayoutEffect(() => {
    const el = menuRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    el.style.left = `${Math.max(4, Math.min(rect.left, window.innerWidth - rect.width - 4))}px`
    el.style.top = `${Math.max(4, Math.min(rect.top, window.innerHeight - rect.height - 4))}px`
  }, [contextMenu])

  const search = (query: string, dir: 'next' | 'prev', regex = useRegex, sensitive = caseSensitive): void => {
    if (!query) { clearSearchInPane(pane.id); setSearchStatus(''); return }
    try {
      if (regex) new RegExp(query)
      setSearchStatus(findInPaneTerminal(pane.id, query, dir, { caseSensitive: sensitive, regex }) ? 'Match found' : 'No matches')
    } catch { setSearchStatus('Invalid regular expression'); clearSearchInPane(pane.id) }
  }
  const runSearch = (dir: 'next' | 'prev'): void => search(searchQuery, dir)

  return (
    <div
      ref={containerRef}
      data-testid={`terminal-pane-${pane.id}`}
      onMouseDown={() => {
        if (!isFocusedPane) {
          setActivePane(tabId, pane.id)
        }
      }}
      onContextMenu={(e) => {
        e.preventDefault()
        setActivePane(tabId, pane.id)
        if (settings.rightClickPaste && !e.shiftKey) {
          setContextMenu(null)
          void navigator.clipboard.readText().then((text) => {
            if (text) termRef.current?.paste(text)
          }).catch(() => {})
          return
        }
        setContextMenu({ x: e.clientX, y: e.clientY })
      }}
      className={`relative w-full h-full flex flex-col overflow-hidden bg-[var(--veyl-terminal-bg)] transition-colors ${
        totalPanesInTab > 1
          ? isFocusedPane
            ? 'ring-1 ring-inset ring-[var(--veyl-accent)]/65'
            : 'opacity-90'
          : ''
      }`}
    >
      {/* Subtle Split Pane Header when multiple panes exist in the same tab */}
      {totalPanesInTab > 1 && (
        <div className="h-6 px-2.5 flex items-center justify-between bg-[var(--veyl-surface-primary)]/90 border-b border-[var(--veyl-border)] text-[11px] select-none shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShellIcon kind={profile?.kind ?? 'pwsh'} size={11} />
            <span
              className={`truncate font-medium ${
                isFocusedPane ? 'text-[var(--veyl-text-primary)]' : 'text-[var(--veyl-text-muted)]'
              }`}
            >
              {profile?.name ?? pane.title}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close Split Pane"
            onClick={(e) => {
              e.stopPropagation()
              closePane(pane.id, tabId)
            }}
            className="p-0.5 rounded text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-elevated)] transition-colors cursor-pointer"
          >
            <X size={11} />
          </button>
        </div>
      )}

      {/* Floating Terminal Search Bar (Ctrl+Shift+F) */}
      {searchOpen && (
        <div
          data-testid="terminal-search-bar"
          onMouseDown={(e) => e.stopPropagation()}
          className="absolute top-2.5 right-4 z-30 flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] shadow-xl text-xs"
        >
          <Search size={13} className="text-[var(--veyl-text-muted)] mr-1" />
          <input
            ref={searchInputRef}
            data-testid="terminal-search-input"
            type="text"
            value={searchQuery}
            placeholder="Find in terminal…"
            onChange={(e) => {
              const val = e.target.value
              setSearchQuery(val)
              search(val, 'next')
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                runSearch(e.shiftKey ? 'prev' : 'next')
              } else if (e.key === 'Escape') {
                e.preventDefault()
                togglePaneSearch(pane.id, false)
              }
            }}
            className="w-44 bg-transparent text-[var(--veyl-text-primary)] placeholder-[var(--veyl-text-muted)] outline-none text-xs"
          />

          <span role="status" className="text-[10px] text-[var(--veyl-text-muted)] whitespace-nowrap">{searchStatus}</span>
          <button
            type="button"
            onClick={() => { setCaseSensitive(!caseSensitive); search(searchQuery, 'next', useRegex, !caseSensitive) }}
            title="Match Case"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
              caseSensitive
                ? 'bg-[var(--veyl-accent)] text-white'
                : 'text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)]'
            }`}
          >
            Aa
          </button>

          <button
            type="button"
            onClick={() => { setUseRegex(!useRegex); search(searchQuery, 'next', !useRegex) }}
            title="Use Regular Expression"
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors cursor-pointer ${
              useRegex
                ? 'bg-[var(--veyl-accent)] text-white'
                : 'text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)]'
            }`}
          >
            .*
          </button>

          <div className="h-3.5 w-[1px] bg-[var(--veyl-border)] mx-0.5" />

          <button
            type="button"
            aria-label="Previous Match"
            onClick={() => runSearch('prev')}
            className="p-1 rounded hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <ChevronUp size={13} />
          </button>
          <button
            type="button"
            aria-label="Next Match"
            onClick={() => runSearch('next')}
            className="p-1 rounded hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <ChevronDown size={13} />
          </button>
          <button
            type="button"
            aria-label="Close Search"
            onClick={() => togglePaneSearch(pane.id, false)}
            className="p-1 rounded hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Error Recovery Banner if shell failed to spawn */}
      {spawnError && (
        <div className="px-3 py-2 bg-[var(--veyl-error)]/15 border-b border-[var(--veyl-error)]/40 flex items-center justify-between text-xs text-[var(--veyl-error)]">
          <span className="truncate">{spawnError}</span>
          <button
            type="button"
            onClick={() => {
              if (termRef.current && fitAddonRef.current) {
                void spawnPtyForPane(termRef.current, fitAddonRef.current)
              }
            }}
            className="flex items-center gap-1 px-2 py-1 rounded bg-[var(--veyl-error)]/20 hover:bg-[var(--veyl-error)]/30 text-[var(--veyl-text-primary)] shrink-0 cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Main xterm.js Canvas Mount Container */}
      <div
        className="flex-1 w-full h-full overflow-hidden"
        style={{ padding: `${settings.terminalPadding}px` }}
      >
        <div ref={xtermHostRef} className="w-full h-full overflow-hidden" />
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          data-testid="terminal-context-menu"
          onMouseDown={(e) => e.stopPropagation()}
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-52 rounded-lg bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] shadow-2xl py-1 text-xs"
        >
          <button
            type="button"
            onClick={() => {
              const sel = termRef.current?.getSelection()
              if (sel) void navigator.clipboard.writeText(sel)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Copy size={12} />
              <span>Copy Selection</span>
            </span>
            <span className="text-[10px] text-[var(--veyl-text-muted)]">Ctrl+C</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.readText().then((txt) => {
                if (txt) termRef.current?.paste(txt)
              })
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ClipboardPaste size={12} />
              <span>Paste</span>
            </span>
            <span className="text-[10px] text-[var(--veyl-text-muted)]">Ctrl+V</span>
          </button>

          <button
            type="button"
            onClick={() => {
              togglePaneSearch(pane.id, true)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Search size={12} />
              <span>Find in Terminal</span>
            </span>
            <span className="text-[10px] text-[var(--veyl-text-muted)]">{settings.shortcuts.terminalSearch}</span>
          </button>

          <div className="my-1 border-t border-[var(--veyl-border)]" />

          <button
            type="button"
            onClick={() => {
              splitPane('vertical', pane.id)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Columns2 size={12} />
              <span>Split Vertically</span>
            </span>
            <span className="text-[10px] text-[var(--veyl-text-muted)]">{settings.shortcuts.splitVertical}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              splitPane('horizontal', pane.id)
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Rows2 size={12} />
              <span>Split Horizontally</span>
            </span>
            <span className="text-[10px] text-[var(--veyl-text-muted)]">{settings.shortcuts.splitHorizontal}</span>
          </button>

          <div className="my-1 border-t border-[var(--veyl-border)]" />

          <button
            type="button"
            onClick={() => {
              const sel = termRef.current?.getSelection() || ''
              setAiPanelOpen(true)
              if (sel && settings.ai.enabled) {
                void sendAiQuery('explain', 'Explain this terminal output or command:', sel)
              }
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center gap-2 hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-accent)] cursor-pointer"
          >
            <Sparkles size={12} />
            <span>Ask AI About Selection</span>
          </button>

          <button
            type="button"
            onClick={() => {
              termRef.current?.clear()
              setContextMenu(null)
            }}
            className="w-full px-3 py-1.5 flex items-center justify-between hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <Trash2 size={12} />
              <span>Clear Display</span>
            </span>
            <span className="text-[10px] text-[var(--veyl-text-muted)]">{settings.shortcuts.clearTerminal}</span>
          </button>
        </div>
      )}
    </div>
  )
}
