import { existsSync, readFileSync, statSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import type { GitContextInfo } from '@shared/types'

const execFileAsync = promisify(execFile)

interface CacheEntry {
  info: GitContextInfo
  expiresAt: number
}

const CACHE_TTL_MS = 3500

export class GitContextService {
  private readonly cache = new Map<string, CacheEntry>()

  private findGitRoot(startDir: string): string | null {
    let current = resolve(startDir)
    for (let depth = 0; depth < 18; depth++) {
      const gitMarker = join(current, '.git')
      if (existsSync(gitMarker)) {
        return current
      }
      const parent = dirname(current)
      if (parent === current) {
        break
      }
      current = parent
    }
    return null
  }

  private readBranchFromHeadFile(gitRoot: string): string | null {
    try {
      const gitPath = join(gitRoot, '.git')
      const st = statSync(gitPath)
      let headFile = join(gitPath, 'HEAD')
      if (st.isFile()) {
        // Git worktree pointer file
        const pointer = readFileSync(gitPath, 'utf-8').trim()
        if (pointer.startsWith('gitdir:')) {
          const gitDir = resolve(gitRoot, pointer.slice('gitdir:'.length).trim())
          headFile = join(gitDir, 'HEAD')
        }
      }
      if (!existsSync(headFile)) {
        return null
      }
      const headContent = readFileSync(headFile, 'utf-8').trim()
      if (headContent.startsWith('ref: refs/heads/')) {
        return headContent.slice('ref: refs/heads/'.length).trim()
      }
      return headContent.slice(0, 7)
    } catch {
      return null
    }
  }

  public async getContext(cwd: string): Promise<GitContextInfo> {
    const normalizedCwd = cwd ? resolve(cwd) : process.cwd()
    const now = Date.now()
    const cached = this.cache.get(normalizedCwd)
    if (cached && cached.expiresAt > now) {
      return cached.info
    }

    const gitRoot = this.findGitRoot(normalizedCwd)
    if (!gitRoot) {
      const noRepoInfo: GitContextInfo = {
        cwd: normalizedCwd,
        isRepo: false,
        branch: null,
        isDirty: false,
        ahead: 0,
        behind: 0
      }
      this.cache.set(normalizedCwd, { info: noRepoInfo, expiresAt: now + CACHE_TTL_MS })
      return noRepoInfo
    }

    const fallbackBranch = this.readBranchFromHeadFile(gitRoot)
    try {
      const { stdout } = await execFileAsync('git', ['status', '--porcelain', '-b'], {
        cwd: gitRoot,
        timeout: 1500,
        windowsHide: true
      })

      const lines = stdout.split(/\r?\n/).filter((l) => l.length > 0)
      let branch = fallbackBranch ?? 'HEAD'
      let ahead = 0
      let behind = 0

      const header = lines[0] ?? ''
      if (header.startsWith('## ')) {
        const branchSegment = header.slice(3)
        if (branchSegment.startsWith('No commits yet on ')) {
          branch = branchSegment.slice('No commits yet on '.length).trim()
        } else {
          const [branchPart] = branchSegment.split('...')
          if (branchPart) {
            branch = branchPart.split(' ')[0] ?? branch
          }
          const aheadMatch = branchSegment.match(/ahead (\d+)/)
          const behindMatch = branchSegment.match(/behind (\d+)/)
          if (aheadMatch?.[1]) ahead = Number.parseInt(aheadMatch[1], 10)
          if (behindMatch?.[1]) behind = Number.parseInt(behindMatch[1], 10)
        }
      }

      const isDirty = lines.length > 1
      const info: GitContextInfo = {
        cwd: normalizedCwd,
        isRepo: true,
        branch,
        isDirty,
        ahead,
        behind
      }
      this.cache.set(normalizedCwd, { info, expiresAt: now + CACHE_TTL_MS })
      return info
    } catch {
      const info: GitContextInfo = {
        cwd: normalizedCwd,
        isRepo: true,
        branch: fallbackBranch ?? 'main',
        isDirty: false,
        ahead: 0,
        behind: 0
      }
      this.cache.set(normalizedCwd, { info, expiresAt: now + CACHE_TTL_MS })
      return info
    }
  }
}
