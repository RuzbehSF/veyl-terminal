import { create } from 'zustand'
import type {
  AiMessage,
  AiTaskKind,
  AppSettings,
  GitContextInfo,
  PersistedSessionLayout,
  ShellProfile,
  Snippet,
  SplitDirection,
  TerminalTab,
  ThemeId
} from '@shared/types'
import { DEFAULT_SETTINGS } from '@shared/schemas/settings.schema'
import {
  collectLeafPanes,
  createLeafPane,
  findPaneById,
  generateUiId,
  getAdjacentPaneId,
  removePaneFromTree,
  sanitizeRestoredTree,
  splitPaneInTree,
  updatePaneInTree,
  updateSplitRatioInTree
} from '../utils/splitTree'
import { focusPaneTerminal } from '../utils/terminalRegistry'

export type SettingsSection = 'appearance' | 'terminal' | 'profiles' | 'ssh' | 'keyboard' | 'ai' | 'about'

export interface AppState {
  initialized: boolean
  settings: AppSettings
  profiles: ShellProfile[]
  tabs: TerminalTab[]
  activeTabId: string
  focusMode: boolean
  commandPaletteOpen: boolean
  settingsModalOpen: boolean
  settingsActiveSection: SettingsSection
  snippetsModalOpen: boolean
  aiPanelOpen: boolean
  aiMessages: AiMessage[]
  aiLoading: boolean
  searchOpenByPane: Record<string, boolean>
  paneDimensions: Record<string, { cols: number; rows: number }>
  paneGitContext: Record<string, GitContextInfo>
  paneProcessStatus: Record<string, 'running' | 'exited' | 'error'>
  recentCommandIds: string[]

  // Lifecycle & Settings
  initializeApp: () => Promise<void>
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>
  resetSettings: () => Promise<void>
  setTheme: (theme: ThemeId) => Promise<void>
  refreshProfiles: () => Promise<void>

  // Tab actions
  createTab: (profileId?: string, customCwd?: string, customTitle?: string) => string
  duplicateTab: (tabId: string) => void
  closeTab: (tabId: string) => void
  renameTab: (tabId: string, title: string) => void
  reorderTabs: (fromIndex: number, toIndex: number) => void
  setActiveTab: (tabId: string) => void
  cycleTab: (offset: 1 | -1) => void

  // Split Pane actions
  setActivePane: (tabId: string, paneId: string) => void
  focusAdjacentPane: (offset: 1 | -1) => void
  splitPane: (direction: SplitDirection, targetPaneId?: string, profileId?: string) => void
  closePane: (paneId?: string, tabId?: string) => void
  updateSplitRatio: (tabId: string, splitId: string, ratio: number) => void
  bindPaneSession: (paneId: string, sessionId: string, cwd: string) => void
  updatePaneCwd: (paneId: string, cwd: string) => void
  setPaneDimensions: (paneId: string, cols: number, rows: number) => void
  setPaneProcessStatus: (paneId: string, status: 'running' | 'exited' | 'error') => void

  // UI Overlays & Productivity
  setCommandPaletteOpen: (open: boolean) => void
  setSettingsModalOpen: (open: boolean, section?: SettingsSection) => void
  setSnippetsModalOpen: (open: boolean) => void
  setAiPanelOpen: (open: boolean) => void
  setFocusMode: (enabled: boolean) => void
  togglePaneSearch: (paneId?: string, forceState?: boolean) => void
  recordRecentCommand: (commandId: string) => void

  // Snippets CRUD
  addSnippet: (input: Omit<Snippet, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>
  updateSnippet: (
    id: string,
    patch: Partial<Omit<Snippet, 'id' | 'createdAt' | 'updatedAt'>>
  ) => Promise<void>
  deleteSnippet: (id: string) => Promise<void>

  // Custom Profiles CRUD
  saveCustomProfile: (profile: ShellProfile) => Promise<void>
  deleteCustomProfile: (profileId: string) => Promise<void>

  // AI Assistant
  sendAiQuery: (task: AiTaskKind, prompt: string, selectedContext?: string) => Promise<void>
  clearAiMessages: () => void

  // Session layout persistence
  persistSessionLayout: () => void
}

function selectPreferredProfile(profiles: ShellProfile[], preferredId: string): ShellProfile {
  const exact = profiles.find((p) => p.id === preferredId && p.available)
  if (exact) return exact
  const pwsh = profiles.find((p) => p.id === 'pwsh' && p.available)
  if (pwsh) return pwsh
  const winPs = profiles.find((p) => p.id === 'powershell' && p.available)
  if (winPs) return winPs
  const cmd = profiles.find((p) => p.id === 'cmd' && p.available)
  if (cmd) return cmd
  return (
    profiles[0] ?? {
      id: 'powershell',
      name: 'Windows PowerShell',
      kind: 'powershell',
      executable: 'powershell.exe',
      args: ['-NoLogo'],
      icon: 'powershell',
      available: true,
      isBuiltIn: true
    }
  )
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  settings: structuredClone(DEFAULT_SETTINGS),
  profiles: [],
  tabs: [],
  activeTabId: '',
  focusMode: false,
  commandPaletteOpen: false,
  settingsModalOpen: false,
  settingsActiveSection: 'appearance',
  snippetsModalOpen: false,
  aiPanelOpen: false,
  aiMessages: [],
  aiLoading: false,
  searchOpenByPane: {},
  paneDimensions: {},
  paneGitContext: {},
  paneProcessStatus: {},
  recentCommandIds: [],

  initializeApp: async () => {
    if (get().initialized) return
    try {
      const [loadedSettings, loadedProfiles, savedLayout, initialLaunchCwd] = await Promise.all([
        window.veyl.settings.load(),
        window.veyl.pty.listProfiles(),
        window.veyl.settings.loadSessionLayout(),
        window.veyl.system.getInitialLaunchDirectory().catch(() => null)
      ])

      const preferredProfile = selectPreferredProfile(
        loadedProfiles,
        loadedSettings.defaultProfileId
      )

      let initialTabs: TerminalTab[] = []
      let initialActiveTabId = ''

      if (
        loadedSettings.restoreSessionOnStartup &&
        savedLayout &&
        Array.isArray(savedLayout.tabs) &&
        savedLayout.tabs.length > 0
      ) {
        initialTabs = savedLayout.tabs.map((savedTab) => {
          const restoredRoot = sanitizeRestoredTree(savedTab.root)
          const leaves = collectLeafPanes(restoredRoot)
          const firstPaneId = leaves[0]?.id ?? generateUiId('pane')
          return {
            id: generateUiId('tab'),
            title: savedTab.title || preferredProfile.name,
            customTitle: savedTab.customTitle,
            profileId: savedTab.profileId || preferredProfile.id,
            root: restoredRoot,
            activePaneId: firstPaneId,
            createdAt: Date.now()
          }
        })
        const activeIdx = Math.min(
          Math.max(0, savedLayout.activeTabIndex),
          initialTabs.length - 1
        )
        initialActiveTabId = initialTabs[activeIdx]!.id
      }

      if (initialLaunchCwd) {
        const folderLabel =
          initialLaunchCwd.replace(/[\\/]+$/, '').split(/[\\/]/).pop() || initialLaunchCwd
        const launchPane = createLeafPane(
          preferredProfile.id,
          preferredProfile.name,
          initialLaunchCwd
        )
        const launchTab: TerminalTab = {
          id: generateUiId('tab'),
          title: preferredProfile.name,
          customTitle: folderLabel,
          profileId: preferredProfile.id,
          root: launchPane,
          activePaneId: launchPane.id,
          createdAt: Date.now()
        }
        initialTabs = [...initialTabs, launchTab]
        initialActiveTabId = launchTab.id
      } else if (initialTabs.length === 0) {
        const initialPane = createLeafPane(
          preferredProfile.id,
          preferredProfile.name,
          loadedSettings.defaultWorkingDirectory || preferredProfile.cwd || ''
        )
        const initialTab: TerminalTab = {
          id: generateUiId('tab'),
          title: preferredProfile.name,
          profileId: preferredProfile.id,
          root: initialPane,
          activePaneId: initialPane.id,
          createdAt: Date.now()
        }
        initialTabs = [initialTab]
        initialActiveTabId = initialTab.id
      }

      set({
        initialized: true,
        settings: loadedSettings,
        profiles: loadedProfiles,
        tabs: initialTabs,
        activeTabId: initialActiveTabId
      })
    } catch {
      const fallbackPane = createLeafPane('powershell', 'PowerShell', '')
      const fallbackTab: TerminalTab = {
        id: generateUiId('tab'),
        title: 'PowerShell',
        profileId: 'powershell',
        root: fallbackPane,
        activePaneId: fallbackPane.id,
        createdAt: Date.now()
      }
      set({
        initialized: true,
        tabs: [fallbackTab],
        activeTabId: fallbackTab.id
      })
    }
  },

  updateSettings: async (patch) => {
    const merged: AppSettings = {
      ...get().settings,
      ...patch
    }
    set({ settings: merged })
    try {
      const saved = await window.veyl.settings.save(merged)
      set({ settings: saved })
    } catch {
      // Keep optimistic update if disk write fails transiently
    }
  },

  resetSettings: async () => {
    try {
      const fresh = await window.veyl.settings.reset()
      const profiles = await window.veyl.pty.listProfiles()
      set({ settings: fresh, profiles })
    } catch {
      set({ settings: structuredClone(DEFAULT_SETTINGS) })
    }
  },

  setTheme: async (theme) => {
    await get().updateSettings({ theme })
  },

  refreshProfiles: async () => {
    const profiles = await window.veyl.pty.listProfiles()
    set({ profiles })
  },

  createTab: (profileId, customCwd, customTitle) => {
    const state = get()
    const profile = selectPreferredProfile(
      state.profiles,
      profileId ?? state.settings.defaultProfileId
    )
    const cwd = customCwd ?? state.settings.defaultWorkingDirectory ?? profile.cwd ?? ''
    const pane = createLeafPane(profile.id, profile.name, cwd)
    const newTab: TerminalTab = {
      id: generateUiId('tab'),
      title: profile.name,
      customTitle,
      profileId: profile.id,
      root: pane,
      activePaneId: pane.id,
      createdAt: Date.now()
    }

    set((prev) => ({
      tabs: [...prev.tabs, newTab],
      activeTabId: newTab.id
    }))

    get().persistSessionLayout()
    focusPaneTerminal(pane.id)
    return newTab.id
  },

  duplicateTab: (tabId) => {
    const state = get()
    const sourceTab = state.tabs.find((t) => t.id === tabId)
    if (!sourceTab) return
    const activeLeaf = findPaneById(sourceTab.root, sourceTab.activePaneId)
    get().createTab(
      activeLeaf?.profileId ?? sourceTab.profileId,
      activeLeaf?.cwd,
      sourceTab.customTitle ? `${sourceTab.customTitle} (Copy)` : undefined
    )
  },

  closeTab: (tabId) => {
    const state = get()
    const targetTab = state.tabs.find((t) => t.id === tabId)
    if (!targetTab) return

    // Terminate all PTY sessions inside the closed tab
    const leaves = collectLeafPanes(targetTab.root)
    for (const leaf of leaves) {
      if (leaf.sessionId) {
        void window.veyl.pty.kill(leaf.sessionId)
      }
    }

    const remaining = state.tabs.filter((t) => t.id !== tabId)
    if (remaining.length === 0) {
      // Always keep at least one active terminal tab open
      const profile = selectPreferredProfile(state.profiles, state.settings.defaultProfileId)
      const freshPane = createLeafPane(
        profile.id,
        profile.name,
        state.settings.defaultWorkingDirectory || profile.cwd || ''
      )
      const freshTab: TerminalTab = {
        id: generateUiId('tab'),
        title: profile.name,
        profileId: profile.id,
        root: freshPane,
        activePaneId: freshPane.id,
        createdAt: Date.now()
      }
      set({
        tabs: [freshTab],
        activeTabId: freshTab.id
      })
      get().persistSessionLayout()
      return
    }

    let nextActiveTabId = state.activeTabId
    if (state.activeTabId === tabId) {
      const closedIndex = state.tabs.findIndex((t) => t.id === tabId)
      const nextTab = remaining[Math.min(closedIndex, remaining.length - 1)] ?? remaining[0]!
      nextActiveTabId = nextTab.id
    }

    set({
      tabs: remaining,
      activeTabId: nextActiveTabId
    })

    const nextActiveTab = remaining.find((t) => t.id === nextActiveTabId)
    if (nextActiveTab) {
      focusPaneTerminal(nextActiveTab.activePaneId)
    }
    get().persistSessionLayout()
  },

  renameTab: (tabId, title) => {
    const trimmed = title.trim()
    set((prev) => ({
      tabs: prev.tabs.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              customTitle: trimmed.length > 0 ? trimmed : undefined
            }
          : tab
      )
    }))
    get().persistSessionLayout()
  },

  reorderTabs: (fromIndex, toIndex) => {
    set((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.tabs.length ||
        toIndex >= prev.tabs.length ||
        fromIndex === toIndex
      ) {
        return prev
      }
      const nextTabs = [...prev.tabs]
      const [moved] = nextTabs.splice(fromIndex, 1)
      if (!moved) return prev
      nextTabs.splice(toIndex, 0, moved)
      return { tabs: nextTabs }
    })
    get().persistSessionLayout()
  },

  setActiveTab: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId)
    if (!tab) return
    set({ activeTabId: tabId })
    focusPaneTerminal(tab.activePaneId)
    get().persistSessionLayout()
  },

  cycleTab: (offset) => {
    const { tabs, activeTabId } = get()
    if (tabs.length <= 1) return
    const currentIdx = tabs.findIndex((t) => t.id === activeTabId)
    const nextIdx = (currentIdx + offset + tabs.length) % tabs.length
    const nextTab = tabs[nextIdx]
    if (nextTab) {
      get().setActiveTab(nextTab.id)
    }
  },

  setActivePane: (tabId, paneId) => {
    set((prev) => ({
      activeTabId: tabId,
      tabs: prev.tabs.map((tab) => (tab.id === tabId ? { ...tab, activePaneId: paneId } : tab))
    }))
    focusPaneTerminal(paneId)
  },

  focusAdjacentPane: (offset) => {
    const state = get()
    const activeTab = state.tabs.find((t) => t.id === state.activeTabId)
    if (!activeTab) return
    const nextPaneId = getAdjacentPaneId(activeTab.root, activeTab.activePaneId, offset)
    get().setActivePane(activeTab.id, nextPaneId)
  },

  splitPane: (direction, targetPaneId, profileId) => {
    const state = get()
    const activeTab = state.tabs.find((t) => t.id === state.activeTabId)
    if (!activeTab) return

    const paneToSplitId = targetPaneId ?? activeTab.activePaneId
    const sourcePane = findPaneById(activeTab.root, paneToSplitId)
    const resolvedProfile = selectPreferredProfile(
      state.profiles,
      profileId ?? sourcePane?.profileId ?? activeTab.profileId
    )
    const cwd = sourcePane?.cwd || state.settings.defaultWorkingDirectory || resolvedProfile.cwd || ''
    const newPane = createLeafPane(resolvedProfile.id, resolvedProfile.name, cwd)

    const nextRoot = splitPaneInTree(activeTab.root, paneToSplitId, direction, newPane)
    set((prev) => ({
      tabs: prev.tabs.map((tab) =>
        tab.id === activeTab.id
          ? {
              ...tab,
              root: nextRoot,
              activePaneId: newPane.id
            }
          : tab
      )
    }))
    get().persistSessionLayout()
    focusPaneTerminal(newPane.id)
  },

  closePane: (paneId, tabId) => {
    const state = get()
    const targetTab = state.tabs.find((t) => t.id === (tabId ?? state.activeTabId))
    if (!targetTab) return

    const targetPaneId = paneId ?? targetTab.activePaneId
    const leafToClose = findPaneById(targetTab.root, targetPaneId)
    if (!leafToClose) return

    const allLeaves = collectLeafPanes(targetTab.root)
    if (allLeaves.length <= 1) {
      // Only one pane in this tab -> close the tab itself
      get().closeTab(targetTab.id)
      return
    }

    if (leafToClose.sessionId) {
      void window.veyl.pty.kill(leafToClose.sessionId)
    }

    const updatedRoot = removePaneFromTree(targetTab.root, targetPaneId)
    if (!updatedRoot) {
      get().closeTab(targetTab.id)
      return
    }

    const remainingLeaves = collectLeafPanes(updatedRoot)
    const nextActivePaneId =
      targetTab.activePaneId === targetPaneId
        ? (remainingLeaves[0]?.id ?? '')
        : targetTab.activePaneId

    set((prev) => ({
      tabs: prev.tabs.map((tab) =>
        tab.id === targetTab.id
          ? {
              ...tab,
              root: updatedRoot,
              activePaneId: nextActivePaneId
            }
          : tab
      )
    }))

    if (nextActivePaneId) {
      focusPaneTerminal(nextActivePaneId)
    }
    get().persistSessionLayout()
  },

  updateSplitRatio: (tabId, splitId, ratio) => {
    set((prev) => ({
      tabs: prev.tabs.map((tab) =>
        tab.id === tabId
          ? {
              ...tab,
              root: updateSplitRatioInTree(tab.root, splitId, ratio)
            }
          : tab
      )
    }))
  },

  bindPaneSession: (paneId, sessionId, cwd) => {
    set((prev) => ({
      paneProcessStatus: {
        ...prev.paneProcessStatus,
        [paneId]: 'running'
      },
      tabs: prev.tabs.map((tab) => ({
        ...tab,
        root: updatePaneInTree(tab.root, paneId, (pane) => ({
          ...pane,
          sessionId,
          cwd: cwd || pane.cwd
        }))
      }))
    }))
    if (cwd) {
      get().updatePaneCwd(paneId, cwd)
    }
  },

  updatePaneCwd: (paneId, cwd) => {
    if (!cwd) return
    set((prev) => ({
      tabs: prev.tabs.map((tab) => ({
        ...tab,
        root: updatePaneInTree(tab.root, paneId, (pane) => ({
          ...pane,
          cwd
        }))
      }))
    }))

    void window.veyl.system
      .getGitContext(cwd)
      .then((gitInfo) => {
        set((prev) => ({
          paneGitContext: {
            ...prev.paneGitContext,
            [paneId]: gitInfo
          }
        }))
      })
      .catch(() => {
        // Ignore git context lookup errors
      })
  },

  setPaneDimensions: (paneId, cols, rows) => {
    set((prev) => {
      const existing = prev.paneDimensions[paneId]
      if (existing && existing.cols === cols && existing.rows === rows) {
        return prev
      }
      return {
        paneDimensions: {
          ...prev.paneDimensions,
          [paneId]: { cols, rows }
        }
      }
    })
  },

  setPaneProcessStatus: (paneId, status) => {
    set((prev) => ({
      paneProcessStatus: {
        ...prev.paneProcessStatus,
        [paneId]: status
      }
    }))
  },

  setCommandPaletteOpen: (open) => {
    set({ commandPaletteOpen: open })
    if (!open) {
      const activeTab = get().tabs.find((t) => t.id === get().activeTabId)
      if (activeTab) focusPaneTerminal(activeTab.activePaneId)
    }
  },

  setSettingsModalOpen: (open, section) => {
    set((prev) => ({
      settingsModalOpen: open,
      settingsActiveSection: section ?? prev.settingsActiveSection
    }))
    if (!open) {
      const activeTab = get().tabs.find((t) => t.id === get().activeTabId)
      if (activeTab) focusPaneTerminal(activeTab.activePaneId)
    }
  },

  setSnippetsModalOpen: (open) => {
    set({ snippetsModalOpen: open })
    if (!open) {
      const activeTab = get().tabs.find((t) => t.id === get().activeTabId)
      if (activeTab) focusPaneTerminal(activeTab.activePaneId)
    }
  },

  setAiPanelOpen: (open) => {
    set({ aiPanelOpen: open })
    if (!open) {
      const activeTab = get().tabs.find((t) => t.id === get().activeTabId)
      if (activeTab) focusPaneTerminal(activeTab.activePaneId)
    }
  },

  setFocusMode: (enabled) => {
    set({ focusMode: enabled })
  },

  togglePaneSearch: (paneId, forceState) => {
    const state = get()
    const activeTab = state.tabs.find((t) => t.id === state.activeTabId)
    const targetPaneId = paneId ?? activeTab?.activePaneId
    if (!targetPaneId) return

    const currentOpen = Boolean(state.searchOpenByPane[targetPaneId])
    const nextOpen = forceState !== undefined ? forceState : !currentOpen
    set((prev) => ({
      searchOpenByPane: {
        ...prev.searchOpenByPane,
        [targetPaneId]: nextOpen
      }
    }))
    if (!nextOpen) {
      focusPaneTerminal(targetPaneId)
    }
  },

  recordRecentCommand: (commandId) => {
    set((prev) => {
      const filtered = prev.recentCommandIds.filter((id) => id !== commandId)
      return {
        recentCommandIds: [commandId, ...filtered].slice(0, 6)
      }
    })
  },

  addSnippet: async (input) => {
    const now = Date.now()
    const newSnippet: Snippet = {
      id: generateUiId('snip'),
      name: input.name.trim(),
      command: input.command,
      description: input.description.trim(),
      tags: input.tags,
      createdAt: now,
      updatedAt: now
    }
    const nextSnippets = [newSnippet, ...get().settings.snippets]
    await get().updateSettings({ snippets: nextSnippets })
  },

  updateSnippet: async (id, patch) => {
    const now = Date.now()
    const nextSnippets = get().settings.snippets.map((s) =>
      s.id === id
        ? {
            ...s,
            ...patch,
            updatedAt: now
          }
        : s
    )
    await get().updateSettings({ snippets: nextSnippets })
  },

  deleteSnippet: async (id) => {
    const nextSnippets = get().settings.snippets.filter((s) => s.id !== id)
    await get().updateSettings({ snippets: nextSnippets })
  },

  saveCustomProfile: async (profile) => {
    const existing = get().settings.customProfiles
    const idx = existing.findIndex((p) => p.id === profile.id)
    const nextCustom =
      idx >= 0
        ? existing.map((p) => (p.id === profile.id ? { ...profile, isBuiltIn: false } : p))
        : [...existing, { ...profile, isBuiltIn: false }]
    await get().updateSettings({ customProfiles: nextCustom })
    await get().refreshProfiles()
  },

  deleteCustomProfile: async (profileId) => {
    const nextCustom = get().settings.customProfiles.filter((p) => p.id !== profileId)
    const nextDefault =
      get().settings.defaultProfileId === profileId ? 'pwsh' : get().settings.defaultProfileId
    await get().updateSettings({
      customProfiles: nextCustom,
      defaultProfileId: nextDefault
    })
    await get().refreshProfiles()
  },

  sendAiQuery: async (task, prompt, selectedContext) => {
    const state = get()
    const activeTab = state.tabs.find((t) => t.id === state.activeTabId)
    const activeLeaf = activeTab ? findPaneById(activeTab.root, activeTab.activePaneId) : null
    const activeProfile = state.profiles.find(
      (p) => p.id === (activeLeaf?.profileId ?? activeTab?.profileId)
    )
    const shellKind = activeProfile?.kind ?? 'pwsh'

    const userMsg: AiMessage = {
      id: generateUiId('ai-msg'),
      role: 'user',
      task,
      content: prompt,
      timestamp: Date.now()
    }

    set((prev) => ({
      aiMessages: [...prev.aiMessages, userMsg],
      aiLoading: true
    }))

    try {
      const response = await window.veyl.ai.query({
        task,
        prompt,
        shellKind,
        selectedContext
      })

      const assistantMsg: AiMessage = {
        id: generateUiId('ai-msg'),
        role: 'assistant',
        task,
        content: response.content,
        suggestedCommand: response.suggestedCommand,
        timestamp: Date.now()
      }

      set((prev) => ({
        aiMessages: [...prev.aiMessages, assistantMsg],
        aiLoading: false
      }))
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      const errorMsg: AiMessage = {
        id: generateUiId('ai-msg'),
        role: 'assistant',
        task,
        content: message,
        timestamp: Date.now(),
        isError: true
      }
      set((prev) => ({
        aiMessages: [...prev.aiMessages, errorMsg],
        aiLoading: false
      }))
    }
  },

  clearAiMessages: () => {
    set({ aiMessages: [] })
  },

  persistSessionLayout: () => {
    const state = get()
    if (!state.initialized || state.tabs.length === 0) return
    const activeIdx = Math.max(
      0,
      state.tabs.findIndex((t) => t.id === state.activeTabId)
    )
    const layout: PersistedSessionLayout = {
      version: 1,
      tabs: state.tabs.map((tab) => ({
        title: tab.title,
        customTitle: tab.customTitle,
        profileId: tab.profileId,
        root: tab.root
      })),
      activeTabIndex: activeIdx
    }
    void window.veyl.settings.saveSessionLayout(layout)
  }
}))
