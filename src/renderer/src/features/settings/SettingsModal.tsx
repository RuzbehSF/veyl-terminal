import React, { useState, useEffect } from 'react'
import {
  Palette,
  Terminal,
  Layers,
  Keyboard,
  Sparkles,
  Info,
  X,
  FolderOpen,
  Plus,
  Trash2,
  Edit3,
  RotateCcw,
  Check,
  AlertTriangle,
  KeyRound,
  Shield,
  Server
} from 'lucide-react'
import type {
  AiProviderKind,
  CursorStyle,
  ShellProfile,
  ShortcutActionId,
  UiDensity
} from '@shared/types'
import { ACCENT_PRESETS, THEME_LIST } from '@shared/themes/themes'
import {
  DEFAULT_SHORTCUT_BINDINGS,
  DEFAULT_SHORTCUT_MAP,
  detectShortcutConflicts,
  eventToShortcutString
} from '@shared/shortcuts/defaults'
import type { AppInfo } from '@shared/contracts/ipc'
import { useAppStore, type SettingsSection } from '../../stores/useAppStore'
import { generateUiId } from '../../utils/splitTree'
import { VeylLogo } from '../../components/VeylLogo'
import { ShellIcon } from '../../components/ShellIcon'
import { SshSettings } from '../ssh/SshSettings'

const DraftInput: React.FC<{ value: string; onSave: (value: string) => void; label: string; placeholder?: string }> = ({ value, onSave, label, placeholder }) => {
  const [draft, setDraft] = useState<string | null>(null)
  return <input type="text" aria-label={label} value={draft ?? value} placeholder={placeholder}
    onFocus={() => setDraft(value)} onChange={(e) => setDraft(e.target.value)}
    onBlur={() => { if (draft !== null && draft !== value) onSave(draft); setDraft(null) }}
    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
    className="w-full min-w-0 px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs font-mono text-[var(--veyl-text-primary)] outline-none" />
}

export const SettingsModal: React.FC = () => {
  const open = useAppStore((s) => s.settingsModalOpen)
  const activeSection = useAppStore((s) => s.settingsActiveSection)
  const setOpen = useAppStore((s) => s.setSettingsModalOpen)
  const settings = useAppStore((s) => s.settings)
  const profiles = useAppStore((s) => s.profiles)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const resetSettings = useAppStore((s) => s.resetSettings)
  const saveCustomProfile = useAppStore((s) => s.saveCustomProfile)
  const deleteCustomProfile = useAppStore((s) => s.deleteCustomProfile)

  const [recordingAction, setRecordingAction] = useState<ShortcutActionId | null>(null)
  const [editingProfile, setEditingProfile] = useState<ShellProfile | null>(null)
  const [profName, setProfName] = useState('')
  const [profExe, setProfExe] = useState('')
  const [profArgs, setProfArgs] = useState('')
  const [profCwd, setProfCwd] = useState('')

  const [hasAiKey, setHasAiKey] = useState(false)
  const [apiKeyDraft, setApiKeyDraft] = useState('')
  const [keyStatusMessage, setKeyStatusMessage] = useState<string | null>(null)
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)
  const [contextMenuRegistered, setContextMenuRegistered] = useState(false)
  const [contextMenuBusy, setContextMenuBusy] = useState(false)

  useEffect(() => {
    if (open) {
      void window.veyl.ai.hasApiKey().then(setHasAiKey).catch(() => {})
      void window.veyl.system.getAppInfo().then(setAppInfo).catch(() => {})
      void window.veyl.system
        .getContextMenuStatus()
        .then(setContextMenuRegistered)
        .catch(() => {})
    }
  }, [open])

  if (!open) return null

  const handleClose = (): void => {
    setRecordingAction(null)
    setEditingProfile(null)
    setOpen(false)
  }

  const conflicts = detectShortcutConflicts(settings.shortcuts)

  const startNewProfile = (): void => {
    const draft: ShellProfile = {
      id: generateUiId('custom-prof'),
      name: '',
      kind: 'custom',
      executable: 'pwsh.exe',
      args: [],
      cwd: '',
      icon: 'custom',
      available: true,
      isBuiltIn: false
    }
    setEditingProfile(draft)
    setProfName('')
    setProfExe('pwsh.exe')
    setProfArgs('-NoLogo')
    setProfCwd('')
  }

  const startEditCustomProfile = (prof: ShellProfile): void => {
    setEditingProfile(prof)
    setProfName(prof.name)
    setProfExe(prof.executable)
    setProfArgs(prof.args.join(' '))
    setProfCwd(prof.cwd ?? '')
  }

  const handleSaveCustomProfile = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!editingProfile || !profName.trim() || !profExe.trim()) return
    const parsedArgs = profArgs
      .split(/\s+/)
      .map((a) => a.trim())
      .filter(Boolean)

    await saveCustomProfile({
      ...editingProfile,
      name: profName.trim(),
      executable: profExe.trim(),
      args: parsedArgs,
      cwd: profCwd.trim() || undefined
    })
    setEditingProfile(null)
  }

  const handlePickDefaultDirectory = async (): Promise<void> => {
    const picked = await window.veyl.system.pickDirectory(settings.defaultWorkingDirectory)
    if (picked) {
      await updateSettings({ defaultWorkingDirectory: picked })
    }
  }

  const handlePickProfileDirectory = async (): Promise<void> => {
    const picked = await window.veyl.system.pickDirectory(profCwd)
    if (picked) {
      setProfCwd(picked)
    }
  }

  const handleSaveApiKey = async (): Promise<void> => {
    if (!apiKeyDraft.trim()) return
    await window.veyl.ai.setApiKey(apiKeyDraft.trim())
    setApiKeyDraft('')
    setHasAiKey(true)
    setKeyStatusMessage('API key encrypted and stored in OS secure storage.')
    setTimeout(() => setKeyStatusMessage(null), 3000)
  }

  const handleClearApiKey = async (): Promise<void> => {
    await window.veyl.ai.clearApiKey()
    setHasAiKey(false)
    setKeyStatusMessage('Stored API key removed.')
    setTimeout(() => setKeyStatusMessage(null), 3000)
  }

  const handleToggleContextMenu = async (): Promise<void> => {
    setContextMenuBusy(true)
    try {
      if (contextMenuRegistered) {
        const ok = await window.veyl.system.unregisterContextMenu()
        if (ok) setContextMenuRegistered(false)
      } else {
        const ok = await window.veyl.system.registerContextMenu()
        if (ok) setContextMenuRegistered(true)
      }
    } finally {
      setContextMenuBusy(false)
    }
  }

  const navItems: Array<{ id: SettingsSection; label: string; icon: React.ReactNode }> = [
    { id: 'appearance', label: 'Appearance', icon: <Palette size={14} /> },
    { id: 'terminal', label: 'Terminal', icon: <Terminal size={14} /> },
    { id: 'profiles', label: 'Profiles', icon: <Layers size={14} /> },
    { id: 'ssh', label: 'SSH Servers', icon: <Server size={14} /> },
    { id: 'keyboard', label: 'Keyboard', icon: <Keyboard size={14} /> },
    { id: 'ai', label: 'AI Assistant', icon: <Sparkles size={14} /> },
    { id: 'about', label: 'About', icon: <Info size={14} /> }
  ]

  return (
    <div
      data-testid="settings-modal-backdrop"
      onMouseDown={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-6"
    >
      <div
        data-testid="settings-modal-dialog"
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        onKeyDown={(e) => { if (e.key === 'Escape' && !recordingAction) { e.stopPropagation(); handleClose() } }}
        aria-label="Veyl Settings"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[620px] max-h-[88vh] rounded-xl bg-[var(--veyl-surface-primary)] border border-[var(--veyl-border)] shadow-2xl overflow-hidden flex select-none"
      >
        {/* Left Navigation Sidebar */}
        <nav className="w-36 sm:w-52 bg-[var(--veyl-surface-secondary)]/45 border-r border-[var(--veyl-border)] p-3 flex flex-col justify-between shrink-0">
          <div className="space-y-1">
            <div className="px-2.5 py-2 flex items-center gap-2 mb-2">
              <VeylLogo size={18} accentColor={settings.accentColor} />
              <div>
                <div className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                  Settings
                </div>
                <div className="text-[10px] text-[var(--veyl-text-muted)]">Veyl Preferences</div>
              </div>
            </div>

            {navItems.map((item) => {
              const isActive = activeSection === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`settings-nav-${item.id}`}
                  onClick={() => setOpen(true, item.id)}
                  className={`w-full px-3 py-2 rounded-lg flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-primary)] border border-[var(--veyl-border)]'
                      : 'text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)]'
                  }`}
                >
                  <span className={isActive ? 'text-[var(--veyl-accent)]' : ''}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            data-testid="reset-all-settings-button"
            onClick={() => void resetSettings()}
            className="w-full px-3 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-[11px] text-[var(--veyl-text-muted)] hover:text-[var(--veyl-error)] hover:bg-[var(--veyl-error)]/10 transition-colors cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>Reset Defaults</span>
          </button>
        </nav>

        {/* Right Section Content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="h-12 px-6 flex items-center justify-between border-b border-[var(--veyl-border)] shrink-0">
            <h2 className="text-sm font-semibold text-[var(--veyl-text-primary)] capitalize">
              {activeSection === 'ai' ? 'AI Assistant' : activeSection}
            </h2>
            <button
              type="button"
              autoFocus
              data-testid="close-settings-button"
              aria-label="Close Settings"
              onClick={handleClose}
              className="p-1.5 rounded-lg text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-6 space-y-6">
            {/* APPEARANCE SECTION */}
            {activeSection === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--veyl-text-muted)] mb-3">
                    Theme
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {THEME_LIST.map((theme) => {
                      const selected = settings.theme === theme.id
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          data-testid={`theme-card-${theme.id}`}
                          onClick={() => void updateSettings({ theme: theme.id })}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            selected
                              ? 'border-[var(--veyl-accent)] bg-[var(--veyl-surface-elevated)] shadow-sm'
                              : 'border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/50 hover:border-[var(--veyl-text-muted)]'
                          }`}
                        >
                          <div
                            className="h-12 rounded-lg mb-2.5 p-2 flex flex-col justify-between border"
                            style={{
                              backgroundColor: theme.ui.appBackground,
                              borderColor: theme.ui.border
                            }}
                          >
                            <div className="flex items-center gap-1">
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: theme.ui.accent }}
                              />
                              <span
                                className="w-8 h-1.5 rounded"
                                style={{ backgroundColor: theme.ui.primaryText, opacity: 0.7 }}
                              />
                            </div>
                            <div className="flex items-center gap-1">
                              <span
                                className="w-3 h-1 rounded"
                                style={{ backgroundColor: theme.terminal.ansi.green }}
                              />
                              <span
                                className="w-4 h-1 rounded"
                                style={{ backgroundColor: theme.terminal.ansi.blue }}
                              />
                              <span
                                className="w-3 h-1 rounded"
                                style={{ backgroundColor: theme.terminal.ansi.magenta }}
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                              {theme.name}
                            </span>
                            {selected && <Check size={13} className="text-[var(--veyl-accent)]" />}
                          </div>
                          <p className="text-[10.5px] text-[var(--veyl-text-muted)] mt-0.5 line-clamp-1">
                            {theme.description}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Accent Color */}
                <div className="pt-2 border-t border-[var(--veyl-border)]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--veyl-text-muted)] mb-3">
                    Accent Color
                  </h3>
                  <div className="flex items-center flex-wrap gap-2.5">
                    {ACCENT_PRESETS.map((preset) => {
                      const active =
                        settings.accentColor.toLowerCase() === preset.value.toLowerCase()
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => void updateSettings({ accentColor: preset.value })}
                          className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 cursor-pointer ${
                            active
                              ? 'border-[var(--veyl-text-primary)] bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-primary)]'
                              : 'border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-secondary)]'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: preset.value }}
                          />
                          <span>{preset.name}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Interface Density & Chrome */}
                <div className="pt-2 border-t border-[var(--veyl-border)] space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--veyl-text-muted)]">
                    Interface & Motion
                  </h3>

                  <div className="flex items-center justify-between py-1.5">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Interface Density
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Adjust tab bar and application chrome compactness
                      </div>
                    </div>
                    <select
                      data-testid="ui-density-select"
                      value={settings.uiDensity}
                      onChange={(e) =>
                        void updateSettings({ uiDensity: e.target.value as UiDensity })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    >
                      <option value="comfortable">Comfortable</option>
                      <option value="compact">Compact</option>
                    </select>
                  </div>

                  <label className="flex items-center justify-between py-1.5 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Show Bottom Status Bar
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Display active shell, directory, Git branch, and terminal geometry
                      </div>
                    </div>
                    <input
                      data-testid="status-bar-toggle"
                      type="checkbox"
                      checked={settings.statusBarVisible}
                      onChange={(e) =>
                        void updateSettings({ statusBarVisible: e.target.checked })
                      }
                      className="w-4 h-4 accent-[var(--veyl-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between py-1.5 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Reduced Motion
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Minimize UI transitions for instant feedback
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.reducedMotion}
                      onChange={(e) =>
                        void updateSettings({
                          reducedMotion: e.target.checked,
                          animationsEnabled: !e.target.checked
                        })
                      }
                      className="w-4 h-4 accent-[var(--veyl-accent)]"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* TERMINAL SECTION */}
            {activeSection === 'terminal' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Default Shell Profile
                    </label>
                    <select
                      data-testid="default-shell-select"
                      value={settings.defaultProfileId}
                      onChange={(e) =>
                        void updateSettings({ defaultProfileId: e.target.value })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    >
                      {profiles
                        .filter((p) => p.available)
                        .map((prof) => (
                          <option key={prof.id} value={prof.id}>
                            {prof.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Font Family
                    </label>
                    <select
                      data-testid="font-family-select"
                      value={settings.fontFamily}
                      onChange={(e) => void updateSettings({ fontFamily: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    >
                      <option value='"JetBrains Mono Variable", "JetBrains Mono", Consolas, "Cascadia Mono", monospace'>
                        JetBrains Mono (Bundled)
                      </option>
                      <option value='"Cascadia Mono", "Cascadia Code", Consolas, monospace'>
                        Cascadia Mono
                      </option>
                      <option value='Consolas, "Courier New", monospace'>Consolas</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Font Size ({settings.fontSize}px)
                    </label>
                    <input
                      data-testid="font-size-input"
                      type="number"
                      min={10}
                      max={32}
                      value={settings.fontSize}
                      onChange={(e) =>
                        void updateSettings({
                          fontSize: Math.max(10, Math.min(32, Number(e.target.value) || 14))
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Line Height ({settings.lineHeight})
                    </label>
                    <input
                      type="number"
                      step={0.05}
                      min={1.0}
                      max={2.2}
                      value={settings.lineHeight}
                      onChange={(e) =>
                        void updateSettings({
                          lineHeight: Math.max(1.0, Math.min(2.2, Number(e.target.value) || 1.35))
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Font Weight
                    </label>
                    <select
                      value={settings.fontWeight}
                      onChange={(e) =>
                        void updateSettings({
                          fontWeight: e.target.value as 'normal' | '500' | '600' | 'bold'
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    >
                      <option value="normal">Regular (400)</option>
                      <option value="500">Medium (500)</option>
                      <option value="600">SemiBold (600)</option>
                      <option value="bold">Bold (700)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Cursor Style
                    </label>
                    <select
                      data-testid="cursor-style-select"
                      value={settings.cursorStyle}
                      onChange={(e) =>
                        void updateSettings({ cursorStyle: e.target.value as CursorStyle })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    >
                      <option value="block">Block (█)</option>
                      <option value="bar">Vertical Bar (▏)</option>
                      <option value="underline">Underline (_)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Padding ({settings.terminalPadding}px)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={36}
                      value={settings.terminalPadding}
                      onChange={(e) =>
                        void updateSettings({
                          terminalPadding: Math.max(0, Math.min(36, Number(e.target.value) || 0))
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Scrollback Lines
                    </label>
                    <input
                      type="number"
                      step={500}
                      min={500}
                      max={50000}
                      value={settings.scrollback}
                      onChange={(e) =>
                        void updateSettings({
                          scrollback: Math.max(500, Math.min(50000, Number(e.target.value) || 5000))
                        })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    />
                  </div>
                </div>

                {/* Starting Directory */}
                <div>
                  <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                    Default Starting Directory
                  </label>
                  <div className="flex items-center gap-2">
                    <DraftInput label="Default Starting Directory" value={settings.defaultWorkingDirectory} placeholder="Leave empty for user home directory (~)"
                      onSave={(value) => void updateSettings({ defaultWorkingDirectory: value })} />
                    <button
                      type="button"
                      onClick={() => void handlePickDefaultDirectory()}
                      className="px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] hover:border-[var(--veyl-accent)] flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderOpen size={13} />
                      <span>Browse</span>
                    </button>
                  </div>
                </div>

                {/* Behavior checkboxes */}
                <div className="pt-2 border-t border-[var(--veyl-border)] space-y-2.5">
                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Blinking Cursor
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Animate terminal cursor blink when focused
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.cursorBlink}
                      onChange={(e) => void updateSettings({ cursorBlink: e.target.checked })}
                      className="w-4 h-4 accent-[var(--veyl-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Font Ligatures
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Combine supported character sequences in the terminal font
                      </div>
                    </div>
                    <input data-testid="ligatures-toggle" type="checkbox" checked={settings.ligatures}
                      onChange={(e) => void updateSettings({ ligatures: e.target.checked })}
                      className="w-4 h-4 accent-[var(--veyl-accent)]" />
                  </label>

                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Paste on Right Click
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Right-click to paste; Shift+right-click opens the terminal menu
                      </div>
                    </div>
                    <input data-testid="right-click-paste-toggle" type="checkbox" checked={settings.rightClickPaste}
                      onChange={(e) => void updateSettings({ rightClickPaste: e.target.checked })}
                      className="w-4 h-4 accent-[var(--veyl-accent)]" />
                  </label>

                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Copy on Select
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Automatically copy highlighted text to clipboard
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.copyOnSelect}
                      onChange={(e) => void updateSettings({ copyOnSelect: e.target.checked })}
                      className="w-4 h-4 accent-[var(--veyl-accent)]"
                    />
                  </label>

                  <label className="flex items-center justify-between py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                        Restore Previous Tab & Split Layout on Startup
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)]">
                        Reopen previous tab and split structure with fresh shell processes
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.restoreSessionOnStartup}
                      onChange={(e) =>
                        void updateSettings({ restoreSessionOnStartup: e.target.checked })
                      }
                      className="w-4 h-4 accent-[var(--veyl-accent)]"
                    />
                  </label>

                  {/* Windows Explorer Right-Click Context Menu Integration */}
                  <div className="pt-3 mt-2 border-t border-[var(--veyl-border)] flex items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-[var(--veyl-text-primary)]">
                          Windows Explorer Right-Click Menu (&ldquo;Open in Veyl Terminal&rdquo;)
                        </span>
                        <span
                          data-testid="context-menu-status-badge"
                          className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                            contextMenuRegistered
                              ? 'bg-[var(--veyl-success)]/15 text-[var(--veyl-success)]'
                              : 'bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-muted)]'
                          }`}
                        >
                          {contextMenuRegistered ? 'Registered' : 'Not Registered'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--veyl-text-muted)] mt-0.5">
                        Right-click on or inside any folder in File Explorer to open a Veyl
                        terminal tab directly in that directory
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="toggle-context-menu-button"
                      disabled={contextMenuBusy}
                      onClick={() => void handleToggleContextMenu()}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                        contextMenuRegistered
                          ? 'bg-[var(--veyl-error)]/15 text-[var(--veyl-error)] hover:bg-[var(--veyl-error)]/25'
                          : 'bg-[var(--veyl-accent)] text-white hover:opacity-90'
                      }`}
                    >
                      {contextMenuRegistered ? 'Remove from Right-Click' : 'Add to Right-Click'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* PROFILES SECTION */}
            {activeSection === 'profiles' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                      Shell Profiles
                    </h3>
                    <p className="text-[11px] text-[var(--veyl-text-muted)]">
                      Detected system shells and user-configured custom profiles
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="add-custom-profile-button"
                    onClick={startNewProfile}
                    className="px-2.5 py-1.5 rounded-lg bg-[var(--veyl-accent)] text-white text-xs font-medium flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                  >
                    <Plus size={13} />
                    <span>Add Profile</span>
                  </button>
                </div>

                {editingProfile && (
                  <form
                    data-testid="custom-profile-form"
                    onSubmit={(e) => void handleSaveCustomProfile(e)}
                    className="p-4 rounded-xl bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-[var(--veyl-text-secondary)] mb-1">
                          Profile Name
                        </label>
                        <input
                          data-testid="custom-profile-name-input"
                          type="text"
                          required
                          value={profName}
                          onChange={(e) => setProfName(e.target.value)}
                          placeholder="e.g., Developer PowerShell"
                          className="w-full px-2.5 py-1.5 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[var(--veyl-text-secondary)] mb-1">
                          Executable Path
                        </label>
                        <input
                          data-testid="custom-profile-exe-input"
                          type="text"
                          required
                          value={profExe}
                          onChange={(e) => setProfExe(e.target.value)}
                          placeholder="pwsh.exe or C:\Windows\System32\cmd.exe"
                          className="w-full px-2.5 py-1.5 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs font-mono text-[var(--veyl-text-primary)] outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-[var(--veyl-text-secondary)] mb-1">
                          Arguments (space-separated)
                        </label>
                        <input
                          type="text"
                          value={profArgs}
                          onChange={(e) => setProfArgs(e.target.value)}
                          placeholder="-NoLogo"
                          className="w-full px-2.5 py-1.5 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs font-mono text-[var(--veyl-text-primary)] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[var(--veyl-text-secondary)] mb-1">
                          Working Directory (optional)
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={profCwd}
                            onChange={(e) => setProfCwd(e.target.value)}
                            placeholder="Default directory"
                            className="flex-1 px-2.5 py-1.5 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs font-mono text-[var(--veyl-text-primary)] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handlePickProfileDirectory()}
                            className="p-1.5 rounded bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
                          >
                            <FolderOpen size={13} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingProfile(null)}
                        className="px-3 py-1.5 rounded text-xs text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-elevated)] cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        data-testid="save-custom-profile-button"
                        className="px-3 py-1.5 rounded bg-[var(--veyl-accent)] text-white text-xs font-medium cursor-pointer"
                      >
                        Save Profile
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {profiles.map((prof) => {
                    const isDefault = prof.id === settings.defaultProfileId
                    return (
                      <div
                        key={prof.id}
                        data-testid={`profile-row-${prof.id}`}
                        className="p-3 rounded-xl bg-[var(--veyl-surface-secondary)]/60 border border-[var(--veyl-border)] flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-[var(--veyl-surface-elevated)] border border-[var(--veyl-border)] flex items-center justify-center shrink-0">
                            <ShellIcon kind={prof.kind} size={15} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                                {prof.name}
                              </span>
                              {isDefault && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--veyl-accent)]/20 text-[var(--veyl-accent)] font-medium">
                                  Default
                                </span>
                              )}
                              {!prof.available && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--veyl-error)]/15 text-[var(--veyl-error)]">
                                  Not Found
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--veyl-text-muted)] truncate">
                              {prof.executable} {prof.args.join(' ')}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {prof.available && !isDefault && (
                            <button
                              type="button"
                              onClick={() => void updateSettings({ defaultProfileId: prof.id })}
                              className="px-2.5 py-1 rounded text-[11px] bg-[var(--veyl-surface-elevated)] hover:bg-[var(--veyl-border)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
                            >
                              Set Default
                            </button>
                          )}
                          {!prof.isBuiltIn && (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditCustomProfile(prof)}
                                className="p-1.5 rounded hover:bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteCustomProfile(prof.id)}
                                className="p-1.5 rounded hover:bg-[var(--veyl-error)]/15 text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-error)] cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {activeSection === 'ssh' && <SshSettings />}

            {/* KEYBOARD SECTION */}
            {activeSection === 'keyboard' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                      Keyboard Shortcuts
                    </h3>
                    <p className="text-[11px] text-[var(--veyl-text-muted)]">
                      Click any shortcut badge to record a new key binding
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updateSettings({ shortcuts: { ...DEFAULT_SHORTCUT_MAP } })
                    }
                    className="px-2.5 py-1 rounded text-xs bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw size={12} />
                    <span>Reset Shortcuts</span>
                  </button>
                </div>

                {conflicts.length > 0 && (
                  <div
                    data-testid="shortcut-conflict-warning"
                    className="p-3 rounded-lg bg-[var(--veyl-warning)]/15 border border-[var(--veyl-warning)]/40 flex items-center gap-2 text-xs text-[var(--veyl-warning)]"
                  >
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>
                      Shortcut conflict detected on{' '}
                      <strong>{conflicts.map((c) => c.keys).join(', ')}</strong>. Assign unique
                      bindings to avoid ambiguity.
                    </span>
                  </div>
                )}

                <div className="space-y-1.5">
                  {Object.values(DEFAULT_SHORTCUT_BINDINGS).map((binding) => {
                    const currentCombo = settings.shortcuts[binding.id] ?? binding.defaultKeys
                    const isRecording = recordingAction === binding.id

                    return (
                      <div
                        key={binding.id}
                        className="px-3.5 py-2.5 rounded-lg bg-[var(--veyl-surface-secondary)]/50 border border-[var(--veyl-border)] flex items-center justify-between"
                      >
                        <div>
                          <div className="text-xs font-medium text-[var(--veyl-text-primary)]">
                            {binding.label}
                          </div>
                          <div className="text-[11px] text-[var(--veyl-text-muted)]">
                            {binding.description}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`shortcut-record-${binding.id}`}
                            onClick={() =>
                              setRecordingAction(isRecording ? null : binding.id)
                            }
                            onKeyDown={(e) => {
                              if (!isRecording) return
                              e.preventDefault()
                              e.stopPropagation()
                              if (e.key === 'Escape') {
                                setRecordingAction(null)
                                return
                              }
                              const recorded = eventToShortcutString(e)
                              if (recorded) {
                                void updateSettings({
                                  shortcuts: {
                                    ...settings.shortcuts,
                                    [binding.id]: recorded
                                  }
                                })
                                setRecordingAction(null)
                              }
                            }}
                            className={`px-2.5 py-1 rounded font-mono text-xs border transition-colors cursor-pointer ${
                              isRecording
                                ? 'bg-[var(--veyl-accent)]/20 border-[var(--veyl-accent)] text-[var(--veyl-accent)] animate-pulse'
                                : 'bg-[var(--veyl-app-bg)] border-[var(--veyl-border)] text-[var(--veyl-text-primary)] hover:border-[var(--veyl-accent)]'
                            }`}
                          >
                            {isRecording ? 'Press keys…' : currentCombo}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* AI SECTION */}
            {activeSection === 'ai' && (
              <div className="space-y-5">
                <div className="p-3.5 rounded-xl bg-[var(--veyl-surface-secondary)]/70 border border-[var(--veyl-border)] flex items-start gap-3">
                  <Shield size={16} className="text-[var(--veyl-accent)] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <div className="font-semibold text-[var(--veyl-text-primary)]">
                      Local-First Privacy & Explicit Execution
                    </div>
                    <p className="text-[11px] text-[var(--veyl-text-muted)] leading-relaxed">
                      Veyl never requires an AI account or internet connection. When enabled, API
                      keys are encrypted using Windows DPAPI via Electron safeStorage and are never
                      saved in plain-text JSON settings. AI-generated commands are never executed
                      automatically.
                    </p>
                  </div>
                </div>

                <label className="flex items-center justify-between py-2 px-3 rounded-lg bg-[var(--veyl-surface-secondary)]/40 border border-[var(--veyl-border)] cursor-pointer">
                  <div>
                    <div className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                      Enable Optional AI Assistant
                    </div>
                    <div className="text-[11px] text-[var(--veyl-text-muted)]">
                      Allow command generation and explanation in the right-side AI panel
                    </div>
                  </div>
                  <input
                    data-testid="ai-enable-checkbox"
                    type="checkbox"
                    checked={settings.ai.enabled}
                    onChange={(e) =>
                      void updateSettings({
                        ai: { ...settings.ai, enabled: e.target.checked }
                      })
                    }
                    className="w-4 h-4 accent-[var(--veyl-accent)]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Provider Protocol
                    </label>
                    <select
                      value={settings.ai.provider}
                      onChange={(e) => {
                        const provider = e.target.value as AiProviderKind
                        const defaultUrl =
                          provider === 'gemini'
                            ? 'https://generativelanguage.googleapis.com/v1beta'
                            : provider === 'anthropic'
                              ? 'https://api.anthropic.com/v1'
                              : 'https://api.openai.com/v1'
                        const defaultModel =
                          provider === 'gemini'
                            ? 'gemini-2.5-flash'
                            : provider === 'anthropic'
                              ? 'claude-3-5-sonnet-latest'
                              : 'gpt-4o-mini'
                        void updateSettings({
                          ai: {
                            ...settings.ai,
                            provider,
                            baseUrl: defaultUrl,
                            model: defaultModel
                          }
                        })
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none"
                    >
                      <option value="openai-compatible">OpenAI / Compatible API</option>
                      <option value="gemini">Google Gemini API</option>
                      <option value="anthropic">Anthropic Claude API</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                      Model Identifier
                    </label>
                    <DraftInput label="Model Identifier" value={settings.ai.model} onSave={(value) => {
                      if (value.trim()) void updateSettings({ ai: { ...useAppStore.getState().settings.ai, model: value.trim() } })
                    }} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--veyl-text-primary)] mb-1">
                    API Base URL
                  </label>
                  <DraftInput label="API Base URL" value={settings.ai.baseUrl} onSave={(value) => {
                    if (value.trim()) void updateSettings({ ai: { ...useAppStore.getState().settings.ai, baseUrl: value.trim() } })
                  }} />
                </div>

                {/* API Key Management */}
                <div className="pt-3 border-t border-[var(--veyl-border)] space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[var(--veyl-text-primary)] flex items-center gap-1.5">
                      <KeyRound size={13} className="text-[var(--veyl-accent)]" />
                      <span>Provider API Key (Secure Storage)</span>
                    </label>
                    <span
                      className={`text-[10.5px] px-2 py-0.5 rounded ${
                        hasAiKey
                          ? 'bg-[var(--veyl-success)]/15 text-[var(--veyl-success)]'
                          : 'bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-muted)]'
                      }`}
                    >
                      {hasAiKey ? 'Key Configured' : 'No Key Stored'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      data-testid="ai-api-key-input"
                      type="password"
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                      placeholder={hasAiKey ? '••••••••••••••••••••••••' : 'Enter API key…'}
                      className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] text-xs font-mono text-[var(--veyl-text-primary)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveApiKey()}
                      disabled={!apiKeyDraft.trim()}
                      className="px-3 py-1.5 rounded-lg bg-[var(--veyl-accent)] text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
                    >
                      Save Key
                    </button>
                    {hasAiKey && (
                      <button
                        type="button"
                        onClick={() => void handleClearApiKey()}
                        className="px-3 py-1.5 rounded-lg bg-[var(--veyl-error)]/15 text-[var(--veyl-error)] text-xs font-medium cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {keyStatusMessage && (
                    <p className="text-[11px] text-[var(--veyl-success)]">{keyStatusMessage}</p>
                  )}
                </div>
              </div>
            )}

            {/* ABOUT SECTION */}
            {activeSection === 'about' && (
              <div className="space-y-6">
                <div className="p-5 rounded-xl bg-[var(--veyl-surface-secondary)]/60 border border-[var(--veyl-border)] flex items-center gap-4">
                  <VeylLogo size={48} accentColor={settings.accentColor} />
                  <div>
                    <h3 className="text-base font-bold text-[var(--veyl-text-primary)]">
                      Veyl Terminal
                    </h3>
                    <p className="text-xs text-[var(--veyl-accent)] font-medium">
                      Your terminal. Your rules.
                    </p>
                    <p className="text-[11px] text-[var(--veyl-text-muted)] mt-1">
                      Version {appInfo?.version ?? '1.0.0'} • Windows ConPTY Desktop Terminal
                      Emulator
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[var(--veyl-surface-secondary)]/40 border border-[var(--veyl-border)]">
                    <div className="text-[10.5px] text-[var(--veyl-text-muted)]">Application ID</div>
                    <div className="font-mono text-[var(--veyl-text-primary)] mt-0.5">
                      com.veyl.terminal
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--veyl-surface-secondary)]/40 border border-[var(--veyl-border)]">
                    <div className="text-[10.5px] text-[var(--veyl-text-muted)]">Runtime</div>
                    <div className="font-mono text-[var(--veyl-text-primary)] mt-0.5">
                      Electron {appInfo?.electronVersion ?? '—'} / Node{' '}
                      {appInfo?.nodeVersion ?? '—'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--veyl-surface-secondary)]/40 border border-[var(--veyl-border)] col-span-2">
                    <div className="text-[10.5px] text-[var(--veyl-text-muted)]">
                      Configuration Directory
                    </div>
                    <div className="font-mono text-[11px] text-[var(--veyl-text-primary)] mt-0.5 break-all select-text">
                      {appInfo?.userDataPath ?? 'Electron userData'}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[var(--veyl-surface-secondary)]/30 border border-[var(--veyl-border)] space-y-1.5 text-xs">
                  <div className="font-semibold text-[var(--veyl-text-primary)]">
                    Design Philosophy
                  </div>
                  <p className="text-[11px] text-[var(--veyl-text-muted)] leading-relaxed">
                    Beautiful by default. Powerful when needed. Invisible when working. Built with
                    Electron, React, TypeScript, Tailwind CSS, xterm.js, and Windows ConPTY via
                    node-pty under the MIT License.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
