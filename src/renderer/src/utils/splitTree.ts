import type { PaneLeafNode, SplitDirection, SplitNode } from '@shared/types'

let idCounter = 0

export function generateUiId(prefix: string): string {
  idCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function createLeafPane(profileId: string, title: string, cwd = ''): PaneLeafNode {
  return {
    type: 'leaf',
    id: generateUiId('pane'),
    sessionId: null,
    profileId,
    cwd,
    title
  }
}

export function collectLeafPanes(node: SplitNode): PaneLeafNode[] {
  if (node.type === 'leaf') {
    return [node]
  }
  return [...collectLeafPanes(node.first), ...collectLeafPanes(node.second)]
}

export function findPaneById(node: SplitNode, paneId: string): PaneLeafNode | null {
  if (node.type === 'leaf') {
    return node.id === paneId ? node : null
  }
  return findPaneById(node.first, paneId) ?? findPaneById(node.second, paneId)
}

export function updatePaneInTree(
  node: SplitNode,
  paneId: string,
  updater: (pane: PaneLeafNode) => PaneLeafNode
): SplitNode {
  if (node.type === 'leaf') {
    return node.id === paneId ? updater(node) : node
  }
  const nextFirst = updatePaneInTree(node.first, paneId, updater)
  const nextSecond = updatePaneInTree(node.second, paneId, updater)
  if (nextFirst === node.first && nextSecond === node.second) {
    return node
  }
  return {
    ...node,
    first: nextFirst,
    second: nextSecond
  }
}

export function splitPaneInTree(
  node: SplitNode,
  targetPaneId: string,
  direction: SplitDirection,
  newPane: PaneLeafNode
): SplitNode {
  if (node.type === 'leaf') {
    if (node.id !== targetPaneId) {
      return node
    }
    return {
      type: 'split',
      id: generateUiId('split'),
      direction,
      ratio: 0.5,
      first: node,
      second: newPane
    }
  }

  const nextFirst = splitPaneInTree(node.first, targetPaneId, direction, newPane)
  const nextSecond = splitPaneInTree(node.second, targetPaneId, direction, newPane)
  if (nextFirst === node.first && nextSecond === node.second) {
    return node
  }
  return {
    ...node,
    first: nextFirst,
    second: nextSecond
  }
}

export function removePaneFromTree(node: SplitNode, targetPaneId: string): SplitNode | null {
  if (node.type === 'leaf') {
    return node.id === targetPaneId ? null : node
  }

  if (node.first.type === 'leaf' && node.first.id === targetPaneId) {
    return node.second
  }
  if (node.second.type === 'leaf' && node.second.id === targetPaneId) {
    return node.first
  }

  const nextFirst = removePaneFromTree(node.first, targetPaneId)
  if (nextFirst === null) {
    return node.second
  }
  const nextSecond = removePaneFromTree(node.second, targetPaneId)
  if (nextSecond === null) {
    return node.first
  }

  if (nextFirst === node.first && nextSecond === node.second) {
    return node
  }
  return {
    ...node,
    first: nextFirst,
    second: nextSecond
  }
}

export function updateSplitRatioInTree(
  node: SplitNode,
  splitId: string,
  ratio: number
): SplitNode {
  const clamped = Math.max(0.15, Math.min(0.85, ratio))
  if (node.type === 'leaf') {
    return node
  }
  if (node.id === splitId) {
    return {
      ...node,
      ratio: clamped
    }
  }
  const nextFirst = updateSplitRatioInTree(node.first, splitId, clamped)
  const nextSecond = updateSplitRatioInTree(node.second, splitId, clamped)
  if (nextFirst === node.first && nextSecond === node.second) {
    return node
  }
  return {
    ...node,
    first: nextFirst,
    second: nextSecond
  }
}

export function getAdjacentPaneId(
  node: SplitNode,
  currentPaneId: string,
  offset: 1 | -1
): string {
  const leaves = collectLeafPanes(node)
  if (leaves.length === 0) return currentPaneId
  const currentIdx = leaves.findIndex((p) => p.id === currentPaneId)
  if (currentIdx === -1) return leaves[0]!.id
  const nextIdx = (currentIdx + offset + leaves.length) % leaves.length
  return leaves[nextIdx]!.id
}

export function sanitizeRestoredTree(node: SplitNode): SplitNode {
  if (node.type === 'leaf') {
    return {
      ...node,
      id: generateUiId('pane'),
      sessionId: null
    }
  }
  return {
    ...node,
    id: generateUiId('split'),
    first: sanitizeRestoredTree(node.first),
    second: sanitizeRestoredTree(node.second)
  }
}
