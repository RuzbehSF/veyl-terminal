import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'
import { DEFAULT_SETTINGS } from '@shared/schemas/settings.schema'

class MockResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

if (typeof window !== 'undefined') {
  window.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver

  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn()
      }))
    })
  }

  if (!navigator.clipboard) {
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
        readText: vi.fn().mockResolvedValue('')
      }
    })
  }

  if (!window.veyl) {
    window.veyl = {
      window: {
        minimize: vi.fn().mockResolvedValue(undefined),
        maximizeOrRestore: vi.fn().mockResolvedValue(false),
        close: vi.fn().mockResolvedValue(undefined),
        isMaximized: vi.fn().mockResolvedValue(false),
        toggleFullscreen: vi.fn().mockResolvedValue(false),
        onMaximizedChange: vi.fn().mockReturnValue(() => {})
      },
      pty: {
        listProfiles: vi.fn().mockResolvedValue([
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
            id: 'powershell',
            name: 'Windows PowerShell',
            kind: 'powershell',
            executable: 'powershell.exe',
            args: ['-NoLogo'],
            icon: 'powershell',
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
        ]),
        spawn: vi.fn().mockImplementation(async (opts: { profileId: string; cwd?: string }) => ({
          sessionId: `mock-session-${Math.random().toString(36).slice(2, 7)}`,
          pid: 12345,
          profile: {
            id: opts.profileId,
            name: opts.profileId === 'cmd' ? 'Command Prompt' : 'PowerShell 7',
            kind: opts.profileId === 'cmd' ? 'cmd' : 'pwsh',
            executable: opts.profileId === 'cmd' ? 'cmd.exe' : 'pwsh.exe',
            args: [],
            icon: opts.profileId === 'cmd' ? 'cmd' : 'pwsh',
            available: true,
            isBuiltIn: true
          },
          cwd: opts.cwd || 'C:\\Users\\Developer'
        })),
        write: vi.fn(),
        resize: vi.fn(),
        kill: vi.fn().mockResolvedValue(undefined),
        onData: vi.fn().mockReturnValue(() => {}),
        onExit: vi.fn().mockReturnValue(() => {})
      },
      settings: {
        load: vi.fn().mockImplementation(async () => structuredClone(DEFAULT_SETTINGS)),
        save: vi.fn().mockImplementation(async (s) => s),
        reset: vi.fn().mockImplementation(async () => structuredClone(DEFAULT_SETTINGS)),
        loadSessionLayout: vi.fn().mockResolvedValue(null),
        saveSessionLayout: vi.fn().mockResolvedValue(undefined)
      },
      system: {
        pickDirectory: vi.fn().mockResolvedValue('C:\\Projects'),
        openExternal: vi.fn().mockResolvedValue(true),
        getGitContext: vi.fn().mockResolvedValue({
          cwd: 'C:\\Users\\Developer',
          isRepo: true,
          branch: 'main',
          isDirty: false,
          ahead: 0,
          behind: 0
        }),
        getAppInfo: vi.fn().mockResolvedValue({
          name: 'veyl-terminal',
          productName: 'Veyl Terminal',
          version: '1.0.0',
          electronVersion: '40.10.2',
          nodeVersion: '24.11.1',
          chromeVersion: '136.0.0',
          platform: 'win32',
          arch: 'x64',
          userDataPath: 'C:\\Users\\Developer\\AppData\\Roaming\\Veyl',
          homedir: 'C:\\Users\\Developer'
        }),
        getInitialLaunchDirectory: vi.fn().mockResolvedValue(null),
        onOpenDirectory: vi.fn().mockReturnValue(() => {}),
        getContextMenuStatus: vi.fn().mockResolvedValue(true),
        registerContextMenu: vi.fn().mockResolvedValue(true),
        unregisterContextMenu: vi.fn().mockResolvedValue(true)
      },
      ai: {
        hasApiKey: vi.fn().mockResolvedValue(false),
        setApiKey: vi.fn().mockResolvedValue(true),
        clearApiKey: vi.fn().mockResolvedValue(true),
        query: vi.fn().mockResolvedValue({
          content: '```powershell\nGet-NetTCPConnection -LocalPort 3000\n```',
          suggestedCommand: 'Get-NetTCPConnection -LocalPort 3000',
          explanation: 'Lists processes using port 3000.',
          model: 'gpt-4o-mini'
        })
      }
    }
  }
}
