export interface PaletteCommandItem {
  id: string
  title: string
  description: string
  category: 'Terminal' | 'Tabs' | 'Panes' | 'Themes' | 'View' | 'Tools'
  shortcut?: string
  keywords: string[]
  action: () => void
}

export function filterPaletteCommands(
  commands: PaletteCommandItem[],
  query: string,
  recentIds: string[] = []
): PaletteCommandItem[] {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) {
    // Place recent commands first when query is empty
    const recents: PaletteCommandItem[] = []
    for (const rid of recentIds) {
      const match = commands.find((c) => c.id === rid)
      if (match) recents.push(match)
    }
    const rest = commands.filter((c) => !recentIds.includes(c.id))
    return [...recents, ...rest]
  }

  const tokens = trimmed.split(/\s+/).filter(Boolean)

  const scored: Array<{ item: PaletteCommandItem; score: number }> = []
  for (const item of commands) {
    const titleLower = item.title.toLowerCase()
    const descLower = item.description.toLowerCase()
    const catLower = item.category.toLowerCase()
    const kwLower = item.keywords.join(' ').toLowerCase()
    const searchable = `${titleLower} ${descLower} ${catLower} ${kwLower}`

    let allMatched = true
    let score = 0

    for (const token of tokens) {
      if (titleLower.startsWith(token)) {
        score += 40
      } else if (titleLower.includes(token)) {
        score += 25
      } else if (kwLower.includes(token)) {
        score += 15
      } else if (searchable.includes(token)) {
        score += 10
      } else {
        // Check subsequence fuzzy match on title
        let tIdx = 0
        for (let i = 0; i < titleLower.length && tIdx < token.length; i++) {
          if (titleLower[i] === token[tIdx]) {
            tIdx++
          }
        }
        if (tIdx === token.length) {
          score += 5
        } else {
          allMatched = false
          break
        }
      }
    }

    if (allMatched && score > 0) {
      if (recentIds.includes(item.id)) {
        score += 4
      }
      scored.push({ item, score })
    }
  }

  scored.sort((a, b) => b.score - a.score)
  return scored.map((s) => s.item)
}
