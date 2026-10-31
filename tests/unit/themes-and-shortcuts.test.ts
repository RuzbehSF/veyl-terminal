import { describe, expect, it } from 'vitest'
import { BUILT_IN_THEMES, THEME_LIST, resolveTheme } from '@shared/themes/themes'
import {
  DEFAULT_SHORTCUT_MAP,
  detectShortcutConflicts,
  eventToShortcutString,
  normalizeKeyCombo
} from '@shared/shortcuts/defaults'
import {
  filterPaletteCommands,
  type PaletteCommandItem
} from '../../src/renderer/src/features/command-palette/commands'

describe('Theme System, Keyboard Shortcuts, and Command Palette Filtering', () => {
  it('provides all 5 required built-in themes with complete UI and ANSI tokens', () => {
    expect(THEME_LIST.map((t) => t.id)).toEqual([
      'veyl-dark',
      'midnight',
      'aurora',
      'tokyo',
      'minimal-light'
    ])
    expect(BUILT_IN_THEMES['veyl-dark'].ui.appBackground).toBe('#090B10')
    expect(BUILT_IN_THEMES['veyl-dark'].ui.accent).toBe('#8B7CF6')
    expect(BUILT_IN_THEMES['minimal-light'].isDark).toBe(false)
  })

  it('resolves custom accent color overrides cleanly', () => {
    const custom = resolveTheme('midnight', '#4ADE80')
    expect(custom.ui.accent).toBe('#4ADE80')
    expect(custom.terminal.cursor).toBe('#4ADE80')

    const fallback = resolveTheme('veyl-dark', 'invalid-hex')
    expect(fallback.ui.accent).toBe('#8B7CF6')
  })

  it('normalizes keyboard shortcuts and detects conflicts accurately', () => {
    expect(normalizeKeyCombo('shift+ctrl+t')).toBe('Ctrl+Shift+T')
    expect(normalizeKeyCombo('Ctrl + =')).toBe('Ctrl+Plus')
    expect(normalizeKeyCombo('Ctrl + -')).toBe('Ctrl+Minus')

    const formatted = eventToShortcutString({
      key: 'p',
      ctrlKey: true,
      shiftKey: true,
      altKey: false,
      metaKey: false
    })
    expect(formatted).toBe('Ctrl+Shift+P')

    // Default map has zero conflicts
    expect(detectShortcutConflicts(DEFAULT_SHORTCUT_MAP)).toHaveLength(0)

    // Introduce a conflict
    const conflicted = {
      ...DEFAULT_SHORTCUT_MAP,
      splitHorizontal: 'Ctrl+Shift+D' // Same as splitVertical
    }
    const conflicts = detectShortcutConflicts(conflicted)
    expect(conflicts).toHaveLength(1)
    expect(conflicts[0]?.keys).toBe('Ctrl+Shift+D')
    expect(conflicts[0]?.actions).toContain('splitVertical')
    expect(conflicts[0]?.actions).toContain('splitHorizontal')
  })

  it('filters command palette items with fuzzy matching and prioritizes recent commands', () => {
    const items: PaletteCommandItem[] = [
      {
        id: 'new-tab',
        title: 'New Terminal Tab',
        description: 'Open a new tab',
        category: 'Tabs',
        keywords: ['create', 'shell'],
        action: () => {}
      },
      {
        id: 'split-vert',
        title: 'Split Pane Vertically',
        description: 'Split left and right',
        category: 'Panes',
        keywords: ['divide', 'column'],
        action: () => {}
      },
      {
        id: 'theme-tokyo',
        title: 'Change Theme: Tokyo',
        description: 'Deep navy theme',
        category: 'Themes',
        keywords: ['dark', 'color'],
        action: () => {}
      }
    ]

    const emptyQuery = filterPaletteCommands(items, '', ['theme-tokyo'])
    expect(emptyQuery[0]?.id).toBe('theme-tokyo')

    const splitResult = filterPaletteCommands(items, 'split vert')
    expect(splitResult).toHaveLength(1)
    expect(splitResult[0]?.id).toBe('split-vert')

    const fuzzyResult = filterPaletteCommands(items, 'tokyo')
    expect(fuzzyResult[0]?.id).toBe('theme-tokyo')
  })
})
