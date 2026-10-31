import React, { useRef, useState } from 'react'
import type { SplitNode } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { TerminalPane } from '../terminal/TerminalPane'

interface SplitContainerProps {
  tabId: string
  node: SplitNode
  activePaneId: string
  isActiveTab: boolean
  totalPanesInTab: number
}

export const SplitContainer: React.FC<SplitContainerProps> = ({
  tabId,
  node,
  activePaneId,
  isActiveTab,
  totalPanesInTab
}) => {
  const updateSplitRatio = useAppStore((s) => s.updateSplitRatio)
  const containerRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  if (node.type === 'leaf') {
    return (
      <TerminalPane
        tabId={tabId}
        pane={node}
        isActiveTab={isActiveTab}
        isFocusedPane={node.id === activePaneId}
        totalPanesInTab={totalPanesInTab}
      />
    )
  }

  const isVerticalSplit = node.direction === 'vertical' // left | right

  const handleMouseDown = (e: React.MouseEvent): void => {
    e.preventDefault()
    const wrapper = containerRef.current
    if (!wrapper) return

    setDragging(true)
    const rect = wrapper.getBoundingClientRect()

    const onMouseMove = (moveEvent: MouseEvent): void => {
      if (isVerticalSplit) {
        if (rect.width <= 0) return
        const nextRatio = (moveEvent.clientX - rect.left) / rect.width
        updateSplitRatio(tabId, node.id, nextRatio)
      } else {
        if (rect.height <= 0) return
        const nextRatio = (moveEvent.clientY - rect.top) / rect.height
        updateSplitRatio(tabId, node.id, nextRatio)
      }
    }

    const onMouseUp = (): void => {
      setDragging(false)
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  const firstPercent = `${(node.ratio * 100).toFixed(2)}%`
  const secondPercent = `${((1 - node.ratio) * 100).toFixed(2)}%`

  return (
    <div
      ref={containerRef}
      data-testid={`split-container-${node.id}`}
      className={`w-full h-full flex overflow-hidden ${isVerticalSplit ? 'flex-row' : 'flex-col'}`}
    >
      <div
        style={isVerticalSplit ? { width: firstPercent } : { height: firstPercent }}
        className="relative overflow-hidden min-w-[80px] min-h-[60px]"
      >
        <SplitContainer
          tabId={tabId}
          node={node.first}
          activePaneId={activePaneId}
          isActiveTab={isActiveTab}
          totalPanesInTab={totalPanesInTab}
        />
      </div>

      {/* Interactive Split Sash */}
      <div
        role="separator"
        aria-orientation={isVerticalSplit ? 'vertical' : 'horizontal'}
        data-testid={`split-sash-${node.id}`}
        onMouseDown={handleMouseDown}
        onDoubleClick={() => updateSplitRatio(tabId, node.id, 0.5)}
        title="Drag to resize split (double-click to reset 50/50)"
        className={`shrink-0 z-20 transition-colors ${
          isVerticalSplit
            ? 'w-1 cursor-col-resize hover:bg-[var(--veyl-accent)]'
            : 'h-1 cursor-row-resize hover:bg-[var(--veyl-accent)]'
        } ${dragging ? 'bg-[var(--veyl-accent)]' : 'bg-[var(--veyl-border)]'}`}
      />

      <div
        style={isVerticalSplit ? { width: secondPercent } : { height: secondPercent }}
        className="relative overflow-hidden min-w-[80px] min-h-[60px]"
      >
        <SplitContainer
          tabId={tabId}
          node={node.second}
          activePaneId={activePaneId}
          isActiveTab={isActiveTab}
          totalPanesInTab={totalPanesInTab}
        />
      </div>
    </div>
  )
}
