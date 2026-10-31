import type { Terminal } from '@xterm/xterm'
import type { FitAddon } from '@xterm/addon-fit'
import type { SearchAddon } from '@xterm/addon-search'

export interface RegisteredTerminalHandle {
  paneId: string
  sessionId: string | null
  terminal: Terminal
  fitAddon: FitAddon
  searchAddon: SearchAddon
}

const byPaneId = new Map<string, RegisteredTerminalHandle>()
const bySessionId = new Map<string, RegisteredTerminalHandle>()

export function registerTerminalHandle(handle: RegisteredTerminalHandle): void {
  byPaneId.set(handle.paneId, handle)
  if (handle.sessionId) {
    bySessionId.set(handle.sessionId, handle)
  }
}

export function bindSessionToPaneHandle(paneId: string, sessionId: string): void {
  const handle = byPaneId.get(paneId)
  if (!handle) return
  if (handle.sessionId) {
    bySessionId.delete(handle.sessionId)
  }
  handle.sessionId = sessionId
  bySessionId.set(sessionId, handle)
}

export function unregisterTerminalHandle(paneId: string): void {
  const handle = byPaneId.get(paneId)
  if (!handle) return
  if (handle.sessionId) {
    bySessionId.delete(handle.sessionId)
  }
  byPaneId.delete(paneId)
}

export function getTerminalHandleByPane(paneId: string): RegisteredTerminalHandle | undefined {
  return byPaneId.get(paneId)
}

export function getTerminalHandleBySession(sessionId: string): RegisteredTerminalHandle | undefined {
  return bySessionId.get(sessionId)
}

export function focusPaneTerminal(paneId: string): void {
  const handle = byPaneId.get(paneId)
  if (handle) {
    requestAnimationFrame(() => {
      try {
        handle.terminal.focus()
      } catch {
        // Ignore if terminal is unmounting
      }
    })
  }
}

export function clearPaneTerminal(paneId: string): void {
  const handle = byPaneId.get(paneId)
  if (handle) {
    handle.terminal.clear()
  }
}

export function getPaneSelection(paneId: string): string {
  const handle = byPaneId.get(paneId)
  if (!handle) return ''
  return handle.terminal.getSelection()
}

export function insertTextIntoPane(paneId: string, text: string): boolean {
  const handle = byPaneId.get(paneId)
  if (!handle || !handle.sessionId || !text) {
    return false
  }
  // Normalize bare newlines without executing unless trailing newline is present
  const sanitized = text.replace(/\r?\n$/, '')
  window.veyl.pty.write(handle.sessionId, sanitized)
  handle.terminal.focus()
  return true
}

export function findInPaneTerminal(
  paneId: string,
  query: string,
  direction: 'next' | 'prev' = 'next',
  options?: { caseSensitive?: boolean; regex?: boolean }
): boolean {
  const handle = byPaneId.get(paneId)
  if (!handle || !query) return false
  const searchOpts = {
    caseSensitive: options?.caseSensitive ?? false,
    regex: options?.regex ?? false,
    incremental: direction === 'next'
  }
  return direction === 'next'
    ? handle.searchAddon.findNext(query, searchOpts)
    : handle.searchAddon.findPrevious(query, searchOpts)
}

export function clearSearchInPane(paneId: string): void {
  const handle = byPaneId.get(paneId)
  if (handle) {
    handle.searchAddon.clearDecorations()
  }
}

export function fitAllRegisteredTerminals(): void {
  for (const handle of byPaneId.values()) {
    try {
      handle.fitAddon.fit()
    } catch {
      // Ignore hidden or zero-dimension container fit errors
    }
  }
}
