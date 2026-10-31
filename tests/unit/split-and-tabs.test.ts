import { describe, expect, it } from 'vitest'
import {
  collectLeafPanes,
  createLeafPane,
  getAdjacentPaneId,
  removePaneFromTree,
  splitPaneInTree,
  updateSplitRatioInTree
} from '../../src/renderer/src/utils/splitTree'
import {
  discoverBuiltInProfiles,
  resolvePreferredProfile
} from '../../src/main/terminal/ShellProfiles'

describe('Split-Pane Layout Tree and Shell Profile Discovery', () => {
  it('supports nested vertical and horizontal split panes and individual pane removal', () => {
    const leftPane = createLeafPane('pwsh', 'PowerShell 7')
    const topRightPane = createLeafPane('cmd', 'Command Prompt')
    const bottomRightPane = createLeafPane('powershell', 'Windows PowerShell')

    // Split root vertically -> Left (PowerShell 7) | Right (CMD)
    const tree1 = splitPaneInTree(leftPane, leftPane.id, 'vertical', topRightPane)
    expect(collectLeafPanes(tree1)).toHaveLength(2)

    // Split topRightPane horizontally -> Top-Right (CMD) / Bottom-Right (Windows PowerShell)
    const tree2 = splitPaneInTree(tree1, topRightPane.id, 'horizontal', bottomRightPane)
    const leaves = collectLeafPanes(tree2)
    expect(leaves.map((l) => l.id)).toEqual([
      leftPane.id,
      topRightPane.id,
      bottomRightPane.id
    ])

    // Cycle focus across panes
    expect(getAdjacentPaneId(tree2, leftPane.id, 1)).toBe(topRightPane.id)
    expect(getAdjacentPaneId(tree2, topRightPane.id, 1)).toBe(bottomRightPane.id)
    expect(getAdjacentPaneId(tree2, bottomRightPane.id, 1)).toBe(leftPane.id)

    // Resize root split container ratio
    if (tree2.type === 'split') {
      const resized = updateSplitRatioInTree(tree2, tree2.id, 0.65)
      expect(resized.type === 'split' && resized.ratio).toBe(0.65)
    }

    // Remove middle pane (topRightPane) and verify remaining 2 panes stay intact
    const afterRemove = removePaneFromTree(tree2, topRightPane.id)
    expect(afterRemove).not.toBeNull()
    expect(collectLeafPanes(afterRemove!).map((l) => l.id)).toEqual([
      leftPane.id,
      bottomRightPane.id
    ])
  })

  it('discovers real Windows shells and prefers PowerShell 7 when available', () => {
    const profiles = discoverBuiltInProfiles(true)
    expect(profiles.length).toBeGreaterThanOrEqual(3)

    const cmdProfile = profiles.find((p) => p.id === 'cmd')
    const winPsProfile = profiles.find((p) => p.id === 'powershell')
    expect(cmdProfile?.available).toBe(true)
    expect(winPsProfile?.available).toBe(true)

    const preferred = resolvePreferredProfile(profiles, 'pwsh')
    expect(preferred.available).toBe(true)

    const fallback = resolvePreferredProfile(profiles, 'non-existent-profile-id')
    expect(fallback.available).toBe(true)
    expect(['pwsh', 'powershell', 'cmd']).toContain(fallback.id)
  })
})
