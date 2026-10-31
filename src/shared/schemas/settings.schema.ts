import { z } from 'zod'
import type { AppSettings, PersistedSessionLayout, ShellProfile, Snippet, SplitNode } from '../types'
import { DEFAULT_SHORTCUT_MAP } from '../shortcuts/defaults'

export const CURRENT_SETTINGS_VERSION = 1

export const ShellKindSchema = z.enum(['pwsh', 'powershell', 'cmd', 'wsl', 'gitbash', 'custom'])

export const ShellProfileSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  kind: ShellKindSchema,
  executable: z.string().min(1).max(512),
  args: z.array(z.string().max(512)).max(32),
  cwd: z.string().max(1024).optional(),
  icon: ShellKindSchema,
  available: z.boolean(),
  isBuiltIn: z.boolean()
})

export const ThemeIdSchema = z.enum(['veyl-dark', 'midnight', 'aurora', 'tokyo', 'minimal-light'])

export const CursorStyleSchema = z.enum(['block', 'bar', 'underline'])
export const UiDensitySchema = z.enum(['compact', 'comfortable'])
export const AiProviderKindSchema = z.enum(['openai-compatible', 'gemini', 'anthropic'])

export const SnippetSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  command: z.string().min(1).max(8192),
  description: z.string().max(500),
  tags: z.array(z.string().max(40)).max(12),
  createdAt: z.number(),
  updatedAt: z.number()
})

export const AiSettingsSchema = z.object({
  enabled: z.boolean(),
  provider: AiProviderKindSchema,
  baseUrl: z.string().min(1).max(512),
  model: z.string().min(1).max(128)
})

export const SshServerSchema = z.object({
  id: z.string().regex(/^ssh-[a-zA-Z0-9-]+$/).max(120),
  name: z.string().trim().min(1).max(120),
  host: z.string().trim().min(1).max(253).regex(/^[a-zA-Z0-9][a-zA-Z0-9.:-]*$/),
  username: z.string().trim().max(128).regex(/^[a-zA-Z0-9_.-]*$/),
  port: z.number().int().min(1).max(65535),
  identityFile: z.string().max(1024).refine((v) => !/[\0\r\n]/.test(v)),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  icon: z.enum(['server', 'cloud', 'shield'])
})

export const DEFAULT_SNIPPETS: Snippet[] = [
  {
    id: 'snip-git-status',
    name: 'Git Status Compact',
    command: 'git status -sb',
    description: 'Show concise branch and working tree status',
    tags: ['git'],
    createdAt: 1730000000000,
    updatedAt: 1730000000000
  },
  {
    id: 'snip-git-log-graph',
    name: 'Git Commit Graph',
    command: 'git log --oneline --graph --decorate -n 15',
    description: 'View visual commit history graph for the last 15 commits',
    tags: ['git'],
    createdAt: 1730000000000,
    updatedAt: 1730000000000
  },
  {
    id: 'snip-port-check',
    name: 'Inspect Listening Port (3000)',
    command: 'netstat -ano | findstr :3000',
    description: 'Find processes listening on port 3000 in Windows',
    tags: ['network', 'windows'],
    createdAt: 1730000000000,
    updatedAt: 1730000000000
  },
  {
    id: 'snip-sys-env',
    name: 'Node & Tooling Versions',
    command: 'node -v && npm -v && git --version',
    description: 'Print installed Node.js, npm, and Git versions',
    tags: ['dev', 'env'],
    createdAt: 1730000000000,
    updatedAt: 1730000000000
  }
]

export const DEFAULT_SETTINGS: AppSettings = {
  version: CURRENT_SETTINGS_VERSION,
  theme: 'veyl-dark',
  accentColor: '#8B7CF6',
  animationsEnabled: true,
  reducedMotion: false,
  uiDensity: 'comfortable',
  statusBarVisible: true,
  defaultProfileId: 'pwsh',
  fontFamily: '"JetBrains Mono Variable", "JetBrains Mono", Consolas, "Cascadia Mono", monospace',
  fontSize: 14,
  fontWeight: 'normal',
  lineHeight: 1.35,
  ligatures: true,
  cursorStyle: 'block',
  cursorBlink: true,
  terminalPadding: 12,
  scrollback: 5000,
  defaultWorkingDirectory: '',
  copyOnSelect: false,
  rightClickPaste: true,
  restoreSessionOnStartup: true,
  customProfiles: [],
  sshServers: [],
  shortcuts: { ...DEFAULT_SHORTCUT_MAP },
  snippets: DEFAULT_SNIPPETS,
  ai: {
    enabled: false,
    provider: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini'
  },
  dismissedOnboardingHint: false
}

export const AppSettingsSchema = z.object({
  version: z.number().int().min(1).default(CURRENT_SETTINGS_VERSION),
  theme: ThemeIdSchema.default(DEFAULT_SETTINGS.theme),
  accentColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .default(DEFAULT_SETTINGS.accentColor),
  animationsEnabled: z.boolean().default(DEFAULT_SETTINGS.animationsEnabled),
  reducedMotion: z.boolean().default(DEFAULT_SETTINGS.reducedMotion),
  uiDensity: UiDensitySchema.default(DEFAULT_SETTINGS.uiDensity),
  statusBarVisible: z.boolean().default(DEFAULT_SETTINGS.statusBarVisible),
  defaultProfileId: z.string().min(1).max(120).default(DEFAULT_SETTINGS.defaultProfileId),
  fontFamily: z.string().min(1).max(400).default(DEFAULT_SETTINGS.fontFamily),
  fontSize: z.number().min(10).max(32).default(DEFAULT_SETTINGS.fontSize),
  fontWeight: z.enum(['normal', '500', '600', 'bold']).default(DEFAULT_SETTINGS.fontWeight),
  lineHeight: z.number().min(1.0).max(2.2).default(DEFAULT_SETTINGS.lineHeight),
  ligatures: z.boolean().default(DEFAULT_SETTINGS.ligatures),
  cursorStyle: CursorStyleSchema.default(DEFAULT_SETTINGS.cursorStyle),
  cursorBlink: z.boolean().default(DEFAULT_SETTINGS.cursorBlink),
  terminalPadding: z.number().int().min(0).max(36).default(DEFAULT_SETTINGS.terminalPadding),
  scrollback: z.number().int().min(500).max(50000).default(DEFAULT_SETTINGS.scrollback),
  defaultWorkingDirectory: z.string().max(1024).default(DEFAULT_SETTINGS.defaultWorkingDirectory),
  copyOnSelect: z.boolean().default(DEFAULT_SETTINGS.copyOnSelect),
  rightClickPaste: z.boolean().default(DEFAULT_SETTINGS.rightClickPaste),
  restoreSessionOnStartup: z.boolean().default(DEFAULT_SETTINGS.restoreSessionOnStartup),
  customProfiles: z.array(ShellProfileSchema).max(50).default([]),
  sshServers: z.array(SshServerSchema).max(100).default([]),
  shortcuts: z
    .record(z.string(), z.string())
    .transform((rec) => ({
      ...DEFAULT_SHORTCUT_MAP,
      ...rec
    }))
    .default({ ...DEFAULT_SHORTCUT_MAP }),
  snippets: z.array(SnippetSchema).max(250).default(DEFAULT_SNIPPETS),
  ai: AiSettingsSchema.default(DEFAULT_SETTINGS.ai),
  dismissedOnboardingHint: z.boolean().default(false)
})

export function migrateAndValidateSettings(raw: unknown): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return structuredClone(DEFAULT_SETTINGS)
  }

  const candidate = { ...(raw as Record<string, unknown>) }

  // Support legacy v0 -> v1 migration
  if (typeof candidate.version !== 'number' || candidate.version < 1) {
    candidate.version = CURRENT_SETTINGS_VERSION
    if (typeof candidate.themeName === 'string' && !candidate.theme) {
      candidate.theme = candidate.themeName
    }
    if (typeof candidate.defaultShell === 'string' && !candidate.defaultProfileId) {
      candidate.defaultProfileId = candidate.defaultShell
    }
  }

  const parsed = AppSettingsSchema.safeParse(candidate)
  if (parsed.success) {
    return parsed.data as AppSettings
  }

  // Partial field-by-field recovery so one bad field does not wipe valid user preferences
  const recovered: Record<string, unknown> = {}
  const shape = AppSettingsSchema.shape
  for (const [key, fieldSchema] of Object.entries(shape)) {
    if (key in candidate) {
      const fieldResult = (fieldSchema as z.ZodTypeAny).safeParse(candidate[key])
      if (fieldResult.success) {
        recovered[key] = fieldResult.data
      }
    }
  }

  return {
    ...structuredClone(DEFAULT_SETTINGS),
    ...recovered,
    version: CURRENT_SETTINGS_VERSION
  } as AppSettings
}

// IPC boundary validation schemas
export const PtySpawnInputSchema = z.object({
  profileId: z.string().min(1).max(120),
  cwd: z.string().max(1024).optional(),
  cols: z.number().int().min(10).max(500),
  rows: z.number().int().min(4).max(300)
})

export const PtyWriteInputSchema = z.object({
  sessionId: z.string().min(1).max(120),
  data: z.string().max(262144)
})

export const PtyResizeInputSchema = z.object({
  sessionId: z.string().min(1).max(120),
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300)
})

export const PtyKillInputSchema = z.object({
  sessionId: z.string().min(1).max(120)
})

export const GitContextQuerySchema = z.object({
  cwd: z.string().min(1).max(1024)
})

export const ExternalUrlInputSchema = z.object({
  url: z.string().min(1).max(2048)
})

export const AiQueryInputSchema = z.object({
  task: z.enum(['generate', 'explain', 'fix-error', 'chat']),
  prompt: z.string().min(1).max(8000),
  shellKind: ShellKindSchema,
  selectedContext: z.string().max(8000).optional()
})

export const AiKeyInputSchema = z.object({
  apiKey: z.string().max(512)
})

const SplitNodeSchema: z.ZodType<SplitNode> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({
      type: z.literal('leaf'),
      id: z.string().min(1).max(120),
      sessionId: z.string().nullable(),
      profileId: z.string().min(1).max(120),
      cwd: z.string().max(1024),
      title: z.string().max(200)
    }),
    z.object({
      type: z.literal('split'),
      id: z.string().min(1).max(120),
      direction: z.enum(['horizontal', 'vertical']),
      ratio: z.number().min(0.1).max(0.9),
      first: SplitNodeSchema,
      second: SplitNodeSchema
    })
  ])
)

export const PersistedSessionLayoutSchema: z.ZodType<PersistedSessionLayout> = z.object({
  version: z.number().int().min(1),
  tabs: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        customTitle: z.string().max(200).optional(),
        profileId: z.string().min(1).max(120),
        root: SplitNodeSchema
      })
    )
    .max(30),
  activeTabIndex: z.number().int().min(0)
})

export function validateCustomProfile(input: unknown): ShellProfile {
  return ShellProfileSchema.parse(input)
}
