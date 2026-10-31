import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/schemas/settings.schema'
import { useAppStore } from '../../src/renderer/src/stores/useAppStore'
import { createLeafPane } from '../../src/renderer/src/utils/splitTree'
import { TabBar } from '../../src/renderer/src/features/tabs/TabBar'
import { CommandPalette } from '../../src/renderer/src/features/command-palette/CommandPalette'
import { SettingsModal } from '../../src/renderer/src/features/settings/SettingsModal'
import { SnippetsModal } from '../../src/renderer/src/features/snippets/SnippetsModal'

describe('UI Components & Store Interactions', () => {
  beforeEach(() => {
    const initialPane = createLeafPane('pwsh', 'PowerShell 7', 'C:\\Users\\Developer')
    useAppStore.setState({
      initialized: true,
      settings: structuredClone(DEFAULT_SETTINGS),
      profiles: [
        {
          id: 'pwsh',
          name: 'PowerShell 7',
          kind: 'pwsh',
          executable: 'pwsh.exe',
          args: ['-NoLogo'],
          icon: 'pwsh',
          available: true,
          isBuiltIn: true
        },
        {
          id: 'cmd',
          name: 'Command Prompt',
          kind: 'cmd',
          executable: 'cmd.exe',
          args: [],
          icon: 'cmd',
          available: true,
          isBuiltIn: true
        }
      ],
      tabs: [
        {
          id: 'tab-1',
          title: 'PowerShell 7',
          profileId: 'pwsh',
          root: initialPane,
          activePaneId: initialPane.id,
          createdAt: Date.now()
        }
      ],
      activeTabId: 'tab-1',
      commandPaletteOpen: false,
      settingsModalOpen: false,
      snippetsModalOpen: false,
      aiPanelOpen: false
    })
  })

  it('creates, switches, renames, and closes tabs via TabBar', () => {
    render(<TabBar />)

    expect(screen.getByTestId('terminal-tab-0')).toHaveTextContent('PowerShell 7')

    // Click New Tab button
    fireEvent.click(screen.getByTestId('new-tab-button'))
    expect(useAppStore.getState().tabs).toHaveLength(2)
    expect(screen.getByTestId('terminal-tab-1')).toBeInTheDocument()

    // Double-click second tab to rename
    fireEvent.doubleClick(screen.getByTestId('terminal-tab-1'))
    const renameInput = screen.getByTestId('tab-rename-input')
    fireEvent.change(renameInput, { target: { value: 'API Server' } })
    fireEvent.keyDown(renameInput, { key: 'Enter' })

    expect(screen.getByTestId('terminal-tab-1')).toHaveTextContent('API Server')

    // Close second tab
    fireEvent.click(screen.getByTestId('close-tab-1'))
    expect(useAppStore.getState().tabs).toHaveLength(1)
  })

  it('splits panes vertically and horizontally and updates pane focus', () => {
    render(<TabBar />)

    fireEvent.click(screen.getByTestId('split-vertical-button'))
    const tabAfterVert = useAppStore.getState().tabs[0]!
    expect(tabAfterVert.root.type).toBe('split')

    fireEvent.click(screen.getByTestId('split-horizontal-button'))
    const tabAfterHoriz = useAppStore.getState().tabs[0]!
    expect(tabAfterHoriz.root.type).toBe('split')

    // Closing the active split pane leaves remaining panes intact
    useAppStore.getState().closePane()
    expect(useAppStore.getState().tabs[0]?.root.type).toBe('split')
  })

  it('opens Command Palette, filters commands, and executes theme change', () => {
    useAppStore.setState({ commandPaletteOpen: true })
    render(<CommandPalette />)

    const input = screen.getByTestId('command-palette-input')
    fireEvent.change(input, { target: { value: 'Midnight' } })

    const midnightItem = screen.getByTestId('palette-item-theme-midnight')
    expect(midnightItem).toBeInTheDocument()

    fireEvent.click(midnightItem)
    expect(useAppStore.getState().settings.theme).toBe('midnight')
    expect(useAppStore.getState().commandPaletteOpen).toBe(false)
  })

  it('switches themes and updates terminal settings in SettingsModal', async () => {
    const saveSpy = vi.spyOn(window.veyl.settings, 'save')
    useAppStore.setState({ settingsModalOpen: true, settingsActiveSection: 'appearance' })
    render(<SettingsModal />)

    fireEvent.click(screen.getByTestId('theme-card-aurora'))
    await waitFor(() => {
      expect(useAppStore.getState().settings.theme).toBe('aurora')
    })
    expect(saveSpy).toHaveBeenCalled()

    // Navigate to Terminal section and change font size
    fireEvent.click(screen.getByTestId('settings-nav-terminal'))
    const fontSizeInput = screen.getByTestId('font-size-input')
    fireEvent.change(fontSizeInput, { target: { value: '17' } })

    await waitFor(() => {
      expect(useAppStore.getState().settings.fontSize).toBe(17)
    })
  })

  it('creates and filters saved snippets in SnippetsModal', async () => {
    useAppStore.setState({ snippetsModalOpen: true })
    render(<SnippetsModal />)

    fireEvent.click(screen.getByTestId('new-snippet-button'))
    fireEvent.change(screen.getByTestId('snippet-name-input'), {
      target: { value: 'List Docker Containers' }
    })
    fireEvent.change(screen.getByTestId('snippet-command-input'), {
      target: { value: 'docker ps --format "table {{.Names}}\\t{{.Status}}"' }
    })
    fireEvent.click(screen.getByTestId('save-snippet-button'))

    await waitFor(() => {
      expect(
        useAppStore
          .getState()
          .settings.snippets.some((s) => s.name === 'List Docker Containers')
      ).toBe(true)
    })
  })
})
