import React from 'react'
import { Terminal, Cpu, Code2, Box, Sparkles } from 'lucide-react'
import type { ShellKind } from '@shared/types'

interface ShellIconProps {
  kind: ShellKind
  size?: number
  className?: string
}

export const ShellIcon: React.FC<ShellIconProps> = ({ kind, size = 14, className = '' }) => {
  switch (kind) {
    case 'pwsh':
      return <Sparkles size={size} className={`text-[var(--veyl-accent)] ${className}`} />
    case 'powershell':
      return <Terminal size={size} className={`text-sky-400 ${className}`} />
    case 'cmd':
      return <Code2 size={size} className={`text-amber-400 ${className}`} />
    case 'wsl':
      return <Box size={size} className={`text-emerald-400 ${className}`} />
    case 'gitbash':
      return <Cpu size={size} className={`text-rose-400 ${className}`} />
    default:
      return <Terminal size={size} className={`text-[var(--veyl-text-secondary)] ${className}`} />
  }
}
