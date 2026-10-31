import { randomUUID } from 'node:crypto'
import type {
  PtyDataEvent,
  PtyExitEvent,
  PtySpawnOptions,
  PtySpawnResult,
  ShellProfile,
  SshServer
} from '@shared/types'
import { PtySession } from './PtySession'
import { getAllProfiles, resolvePreferredProfile } from './ShellProfiles'

export interface PtyManagerCallbacks {
  onData: (event: PtyDataEvent) => void
  onExit: (event: PtyExitEvent) => void
}

const MAX_CONCURRENT_SESSIONS = 64

export class PtyManager {
  private readonly sessions = new Map<string, PtySession>()
  private readonly callbacks: PtyManagerCallbacks
  private customProfilesProvider: () => ShellProfile[]

  constructor(
    callbacks: PtyManagerCallbacks,
    customProfilesProvider: () => ShellProfile[] = () => [],
    private readonly sshServersProvider: () => SshServer[] = () => []
  ) {
    this.callbacks = callbacks
    this.customProfilesProvider = customProfilesProvider
  }

  public listProfiles(): ShellProfile[] {
    return getAllProfiles(this.customProfilesProvider(), this.sshServersProvider())
  }

  public spawnSession(options: PtySpawnOptions): PtySpawnResult {
    if (this.sessions.size >= MAX_CONCURRENT_SESSIONS) {
      throw new Error(`Maximum concurrent PTY session limit (${MAX_CONCURRENT_SESSIONS}) reached.`)
    }

    const profiles = this.listProfiles()
    const requested = profiles.find((p) => p.id === options.profileId)
    let profile: ShellProfile
    if (requested) {
      if (!requested.available) {
        throw new Error(
          `Requested shell profile "${requested.name}" (${requested.executable}) is not available on this machine.`
        )
      }
      profile = requested
    } else {
      if (options.profileId.startsWith('ssh-')) throw new Error('SSH server no longer exists.')
      profile = resolvePreferredProfile(profiles, options.profileId)
    }

    const sessionId = `pty-${randomUUID()}`
    const session = new PtySession(
      sessionId,
      profile,
      {
        cwd: options.cwd,
        cols: options.cols,
        rows: options.rows
      },
      {
        onData: (id, data) => {
          this.callbacks.onData({ sessionId: id, data })
        },
        onExit: (id, exitCode, signal) => {
          this.sessions.delete(id)
          this.callbacks.onExit({ sessionId: id, exitCode, signal })
        }
      }
    )

    const pid = session.start()
    this.sessions.set(sessionId, session)

    return {
      sessionId,
      pid,
      profile,
      cwd: session.cwd
    }
  }

  public write(sessionId: string, data: string): void {
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }
    session.write(data)
  }

  public resize(sessionId: string, cols: number, rows: number): void {
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }
    session.resize(cols, rows)
  }

  public kill(sessionId: string): void {
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }
    this.sessions.delete(sessionId)
    session.dispose()
  }

  public getSessionCount(): number {
    return this.sessions.size
  }

  public hasSession(sessionId: string): boolean {
    return this.sessions.has(sessionId)
  }

  public disposeAll(): void {
    for (const [id, session] of this.sessions.entries()) {
      this.sessions.delete(id)
      session.dispose()
    }
  }
}
