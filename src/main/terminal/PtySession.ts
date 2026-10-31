import { existsSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import * as pty from 'node-pty'
import type { IDisposable, IPty } from 'node-pty'
import type { ShellProfile } from '@shared/types'
import { isValidExecutableString } from '../security/validator'

export interface PtySessionEvents {
  onData: (sessionId: string, data: string) => void
  onExit: (sessionId: string, exitCode: number, signal?: number) => void
}

const MAX_BUFFER_SIZE = 65536
const FLUSH_INTERVAL_MS = 4

export class PtySession {
  public readonly id: string
  public readonly profile: ShellProfile
  public readonly cwd: string
  private ptyProcess: IPty | null = null
  private dataDisposable: IDisposable | null = null
  private exitDisposable: IDisposable | null = null
  private disposed = false
  private outputBuffer = ''
  private flushTimer: NodeJS.Timeout | null = null
  private cols: number
  private rows: number
  private readonly events: PtySessionEvents

  constructor(
    id: string,
    profile: ShellProfile,
    options: { cwd?: string; cols: number; rows: number },
    events: PtySessionEvents
  ) {
    this.id = id
    this.profile = profile
    this.cols = Math.max(2, Math.min(500, Math.floor(options.cols || 80)))
    this.rows = Math.max(2, Math.min(300, Math.floor(options.rows || 24)))
    this.cwd = this.resolveWorkingDirectory(options.cwd || profile.cwd)
    this.events = events
  }

  private resolveWorkingDirectory(requestedCwd?: string): string {
    if (requestedCwd && requestedCwd.trim().length > 0) {
      const candidate = requestedCwd.trim()
      try {
        if (existsSync(candidate) && statSync(candidate).isDirectory()) {
          return candidate
        }
      } catch {
        // Fall through to home directory
      }
    }
    const home = homedir()
    return existsSync(home) ? home : process.cwd()
  }

  public start(): number {
    if (this.disposed) {
      throw new Error(`Cannot start disposed PTY session ${this.id}`)
    }
    if (!this.profile.available || !isValidExecutableString(this.profile.executable)) {
      throw new Error(`Shell profile "${this.profile.name}" executable is invalid or unavailable.`)
    }

    const sanitizedEnv: Record<string, string> = {}
    for (const [key, value] of Object.entries(process.env)) {
      if (typeof value === 'string') {
        sanitizedEnv[key] = value
      }
    }
    sanitizedEnv.TERM = 'xterm-256color'
    sanitizedEnv.COLORTERM = 'truecolor'
    sanitizedEnv.TERM_PROGRAM = 'Veyl'
    sanitizedEnv.TERM_PROGRAM_VERSION = '1.0.0'

    try {
      this.ptyProcess = pty.spawn(this.profile.executable, this.profile.args ?? [], {
        name: 'xterm-256color',
        cols: this.cols,
        rows: this.rows,
        cwd: this.cwd,
        env: sanitizedEnv,
        useConpty: process.platform === 'win32'
      })
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      throw new Error(`Failed to spawn shell "${this.profile.name}" (${this.profile.executable}): ${message}`)
    }

    this.dataDisposable = this.ptyProcess.onData((chunk: string) => {
      if (this.disposed) return
      this.enqueueOutput(chunk)
    })

    this.exitDisposable = this.ptyProcess.onExit(({ exitCode, signal }) => {
      if (this.disposed) return
      this.flushOutput()
      this.disposed = true
      this.cleanupListeners()
      this.events.onExit(this.id, exitCode, signal)
    })

    return this.ptyProcess.pid
  }

  private enqueueOutput(chunk: string): void {
    this.outputBuffer += chunk
    if (this.outputBuffer.length >= MAX_BUFFER_SIZE) {
      this.flushOutput()
      return
    }
    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushOutput()
      }, FLUSH_INTERVAL_MS)
    }
  }

  private flushOutput(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    if (this.outputBuffer.length > 0 && !this.disposed) {
      const payload = this.outputBuffer
      this.outputBuffer = ''
      this.events.onData(this.id, payload)
    }
  }

  public get pid(): number {
    return this.ptyProcess?.pid ?? -1
  }

  public get isDisposed(): boolean {
    return this.disposed
  }

  public get dimensions(): { cols: number; rows: number } {
    return { cols: this.cols, rows: this.rows }
  }

  public write(data: string): void {
    if (this.disposed || !this.ptyProcess || !data) {
      return
    }
    try {
      this.ptyProcess.write(data)
    } catch {
      // Ignore write errors if process is simultaneously exiting
    }
  }

  public resize(cols: number, rows: number): void {
    if (this.disposed || !this.ptyProcess) {
      return
    }
    const nextCols = Math.max(2, Math.min(500, Math.floor(cols)))
    const nextRows = Math.max(2, Math.min(300, Math.floor(rows)))
    if (nextCols === this.cols && nextRows === this.rows) {
      return
    }
    this.cols = nextCols
    this.rows = nextRows
    try {
      this.ptyProcess.resize(nextCols, nextRows)
    } catch {
      // ConPTY may throw if resized while process is exiting
    }
  }

  private cleanupListeners(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    this.outputBuffer = ''
    try {
      this.dataDisposable?.dispose()
    } catch {
      // ignore
    }
    try {
      this.exitDisposable?.dispose()
    } catch {
      // ignore
    }
    this.dataDisposable = null
    this.exitDisposable = null
  }

  public dispose(): void {
    if (this.disposed) {
      return
    }
    this.disposed = true
    this.cleanupListeners()
    const proc = this.ptyProcess
    this.ptyProcess = null
    if (proc) {
      try {
        proc.kill()
      } catch {
        // Ignore ConPTY kill errors when process already exited
      }
    }
  }
}
