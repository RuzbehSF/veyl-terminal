import type { ThemeDefinition, ThemeId } from '../types'

export const BUILT_IN_THEMES: Record<ThemeId, ThemeDefinition> = {
  'veyl-dark': {
    id: 'veyl-dark',
    name: 'Veyl Dark',
    description: 'Signature graphite, deep obsidian, and soft violet accents.',
    isDark: true,
    ui: {
      appBackground: '#090B10',
      primarySurface: '#101319',
      secondarySurface: '#171B24',
      elevatedSurface: '#1E2330',
      primaryText: '#F3F5FA',
      secondaryText: '#A1A8B8',
      mutedText: '#6E778A',
      accent: '#8B7CF6',
      accentHover: '#A79BFF',
      border: '#252B38',
      success: '#4ADE80',
      warning: '#FBBF24',
      error: '#FB7185'
    },
    terminal: {
      background: '#090B10',
      foreground: '#F3F5FA',
      cursor: '#8B7CF6',
      cursorAccent: '#090B10',
      selectionBackground: 'rgba(139, 124, 246, 0.28)',
      ansi: {
        black: '#171B24',
        red: '#FB7185',
        green: '#4ADE80',
        yellow: '#FBBF24',
        blue: '#60A5FA',
        magenta: '#C084FC',
        cyan: '#2DD4BF',
        white: '#E2E8F0',
        brightBlack: '#6E778A',
        brightRed: '#FDA4AF',
        brightGreen: '#86EFAC',
        brightYellow: '#FDE047',
        brightBlue: '#93C5FD',
        brightMagenta: '#D8B4FE',
        brightCyan: '#5EEAD4',
        brightWhite: '#FFFFFF'
      }
    }
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep carbon black with crisp ice-blue precision highlights.',
    isDark: true,
    ui: {
      appBackground: '#05070B',
      primarySurface: '#0B0F17',
      secondarySurface: '#111824',
      elevatedSurface: '#182132',
      primaryText: '#F1F5F9',
      secondaryText: '#94A3B8',
      mutedText: '#64748B',
      accent: '#38BDF8',
      accentHover: '#7DD3FC',
      border: '#1E293B',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#F87171'
    },
    terminal: {
      background: '#05070B',
      foreground: '#F1F5F9',
      cursor: '#38BDF8',
      cursorAccent: '#05070B',
      selectionBackground: 'rgba(56, 189, 248, 0.26)',
      ansi: {
        black: '#0F172A',
        red: '#F87171',
        green: '#34D399',
        yellow: '#FBBF24',
        blue: '#38BDF8',
        magenta: '#A78BFA',
        cyan: '#22D3EE',
        white: '#E2E8F0',
        brightBlack: '#64748B',
        brightRed: '#FCA5A5',
        brightGreen: '#6EE7B7',
        brightYellow: '#FDE68A',
        brightBlue: '#7DD3FC',
        brightMagenta: '#C4B5FD',
        brightCyan: '#67E8F9',
        brightWhite: '#F8FAFC'
      }
    }
  },
  aurora: {
    id: 'aurora',
    name: 'Aurora',
    description: 'Nordic dark slate with restrained emerald and teal tones.',
    isDark: true,
    ui: {
      appBackground: '#070D0E',
      primarySurface: '#0D1618',
      secondarySurface: '#132024',
      elevatedSurface: '#1A2B30',
      primaryText: '#ECFDF5',
      secondaryText: '#99B8B4',
      mutedText: '#5F7E7B',
      accent: '#2DD4BF',
      accentHover: '#5EEAD4',
      border: '#1F353A',
      success: '#34D399',
      warning: '#FBBF24',
      error: '#FB7185'
    },
    terminal: {
      background: '#070D0E',
      foreground: '#ECFDF5',
      cursor: '#2DD4BF',
      cursorAccent: '#070D0E',
      selectionBackground: 'rgba(45, 212, 191, 0.26)',
      ansi: {
        black: '#132024',
        red: '#FB7185',
        green: '#34D399',
        yellow: '#FBBF24',
        blue: '#38BDF8',
        magenta: '#A78BFA',
        cyan: '#2DD4BF',
        white: '#D1FAE5',
        brightBlack: '#5F7E7B',
        brightRed: '#FDA4AF',
        brightGreen: '#6EE7B7',
        brightYellow: '#FDE68A',
        brightBlue: '#7DD3FC',
        brightMagenta: '#C4B5FD',
        brightCyan: '#5EEAD4',
        brightWhite: '#FFFFFF'
      }
    }
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo',
    description: 'Deep twilight navy with indigo and lavender highlights.',
    isDark: true,
    ui: {
      appBackground: '#0F111A',
      primarySurface: '#161926',
      secondarySurface: '#1E2233',
      elevatedSurface: '#262B40',
      primaryText: '#C0CAF5',
      secondaryText: '#9AA5CE',
      mutedText: '#565F89',
      accent: '#7AA2F7',
      accentHover: '#99B8FF',
      border: '#292E42',
      success: '#9ECE6A',
      warning: '#E0AF68',
      error: '#F7768E'
    },
    terminal: {
      background: '#0F111A',
      foreground: '#C0CAF5',
      cursor: '#7AA2F7',
      cursorAccent: '#0F111A',
      selectionBackground: 'rgba(122, 162, 247, 0.28)',
      ansi: {
        black: '#15161E',
        red: '#F7768E',
        green: '#9ECE6A',
        yellow: '#E0AF68',
        blue: '#7AA2F7',
        magenta: '#BB9AF7',
        cyan: '#7DCFFF',
        white: '#A9B1D6',
        brightBlack: '#565F89',
        brightRed: '#FF899D',
        brightGreen: '#B9F27C',
        brightYellow: '#FF9E64',
        brightBlue: '#8DB0FF',
        brightMagenta: '#C7A9FF',
        brightCyan: '#B4F9F8',
        brightWhite: '#FFFFFF'
      }
    }
  },
  'minimal-light': {
    id: 'minimal-light',
    name: 'Minimal Light',
    description: 'Clean daylight surface with high-contrast architectural typography.',
    isDark: false,
    ui: {
      appBackground: '#F8FAFC',
      primarySurface: '#F1F5F9',
      secondarySurface: '#E2E8F0',
      elevatedSurface: '#FFFFFF',
      primaryText: '#0F172A',
      secondaryText: '#475569',
      mutedText: '#64748B',
      accent: '#6366F1',
      accentHover: '#4F46E5',
      border: '#CBD5E1',
      success: '#16A34A',
      warning: '#D97706',
      error: '#E11D48'
    },
    terminal: {
      background: '#F8FAFC',
      foreground: '#0F172A',
      cursor: '#6366F1',
      cursorAccent: '#F8FAFC',
      selectionBackground: 'rgba(99, 102, 241, 0.22)',
      ansi: {
        black: '#0F172A',
        red: '#E11D48',
        green: '#16A34A',
        yellow: '#CA8A04',
        blue: '#2563EB',
        magenta: '#9333EA',
        cyan: '#0891B2',
        white: '#64748B',
        brightBlack: '#475569',
        brightRed: '#F43F5E',
        brightGreen: '#22C55E',
        brightYellow: '#EAB308',
        brightBlue: '#3B82F6',
        brightMagenta: '#A855F7',
        brightCyan: '#06B6D4',
        brightWhite: '#020617'
      }
    }
  }
}

export const THEME_LIST: ThemeDefinition[] = Object.values(BUILT_IN_THEMES)

export const ACCENT_PRESETS = [
  { name: 'Veyl Violet', value: '#8B7CF6' },
  { name: 'Electric Indigo', value: '#6366F1' },
  { name: 'Sky Cyan', value: '#38BDF8' },
  { name: 'Aurora Teal', value: '#2DD4BF' },
  { name: 'Emerald', value: '#4ADE80' },
  { name: 'Amber Gold', value: '#FBBF24' },
  { name: 'Rose Coral', value: '#FB7185' }
] as const

export function resolveTheme(themeId: ThemeId, customAccent?: string): ThemeDefinition {
  const base = BUILT_IN_THEMES[themeId] ?? BUILT_IN_THEMES['veyl-dark']
  if (!customAccent || !/^#[0-9A-Fa-f]{6}$/.test(customAccent)) {
    return base
  }
  return {
    ...base,
    ui: {
      ...base.ui,
      accent: customAccent,
      accentHover: customAccent
    },
    terminal: {
      ...base.terminal,
      cursor: customAccent
    }
  }
}
