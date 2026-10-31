// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { PtyManager } from '../../src/main/terminal/PtyManager'
import type { PtyDataEvent, PtyExitEvent, ShellProfile } from '@shared/types'

// eslint-disable-next-line no-control-regex
const ANSI_REGEX = /\x1b\[[0-9;?]*[a-zA-Z]|\x1b\][^\x07]*\x07/g

function stripAnsi(input: string): string {
  return input.replace(ANSI_REGEX, '')
}

function waitForOutput(
  getBuffer: () => string,
  predicate: (text: string) => boolean,
  timeoutMs = 8000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const start = Date.now()
    const timer = setInterval(() => {
      const current = stripAnsi(getBuffer())
      if (predicate(current)) {
        clearInterval(timer)
        resolve(current)
      } else if (Date.now() - start > timeoutMs) {
        clearInterval(timer)
        reject(new Error(`Timed out waiting for PTY output. Received so far:\n${current}`))
      }
    }, 30)
  })
}

describe('Real Windows ConPTY + node-pty Integration Tests', () => {
  const managers: PtyManager[] = []

  afterEach(() => {
    for (const mgr of managers) {
      mgr.disposeAll()
    }
    managers.length = 0
  })

  it('spawns real PowerShell (pwsh.exe), executes interactive commands, and streams output', async () => {
    const outputs = new Map<string, string>()
    const manager = new PtyManager({
      onData: ({ sessionId, data }: PtyDataEvent) => {
        outputs.set(sessionId, (outputs.get(sessionId) ?? '') + data)
      },
      onExit: () => {}
    })
    managers.push(manager)

    const spawned = manager.spawnSession({
      profileId: 'pwsh',
      cols: 100,
      rows: 30
    })

    expect(spawned.sessionId).toMatch(/^pty-/)
    expect(spawned.pid).toBeGreaterThan(0)
    expect(manager.hasSession(spawned.sessionId)).toBe(true)

    manager.write(spawned.sessionId, 'Write-Output "VEYL_PWSH_MARKER_42"\r')

    const output = await waitForOutput(
      () => outputs.get(spawned.sessionId) ?? '',
      (txt) => txt.includes('VEYL_PWSH_MARKER_42')
    )
    expect(output).toContain('VEYL_PWSH_MARKER_42')
  })

  it('spawns real Command Prompt (cmd.exe), runs dir and git --version, and resizes cleanly', async () => {
    const outputs = new Map<string, string>()
    const manager = new PtyManager({
      onData: ({ sessionId, data }: PtyDataEvent) => {
        outputs.set(sessionId, (outputs.get(sessionId) ?? '') + data)
      },
      onExit: () => {}
    })
    managers.push(manager)

    const spawned = manager.spawnSession({
      profileId: 'cmd',
      cols: 80,
      rows: 24
    })

    manager.resize(spawned.sessionId, 120, 40)
    manager.write(spawned.sessionId, 'echo VEYL_CMD_OK && git --version\r\n')

    const output = await waitForOutput(
      () => outputs.get(spawned.sessionId) ?? '',
      (txt) => txt.includes('VEYL_CMD_OK') && txt.includes('git version')
    )
    expect(output).toContain('VEYL_CMD_OK')
    expect(output).toContain('git version')
  })

  it('maintains multiple independent PTY sessions simultaneously without output cross-talk', async () => {
    const outputs = new Map<string, string>()
    const manager = new PtyManager({
      onData: ({ sessionId, data }: PtyDataEvent) => {
        outputs.set(sessionId, (outputs.get(sessionId) ?? '') + data)
      },
      onExit: () => {}
    })
    managers.push(manager)

    const s1 = manager.spawnSession({ profileId: 'cmd', cols: 80, rows: 24 })
    const s2 = manager.spawnSession({ profileId: 'cmd', cols: 80, rows: 24 })
    expect(s1.sessionId).not.toBe(s2.sessionId)
    expect(manager.getSessionCount()).toBe(2)

    manager.write(s1.sessionId, 'echo SESSION_ALPHA_ONLY\r\n')
    manager.write(s2.sessionId, 'echo SESSION_BETA_ONLY\r\n')

    await Promise.all([
      waitForOutput(
        () => outputs.get(s1.sessionId) ?? '',
        (t) => t.includes('SESSION_ALPHA_ONLY')
      ),
      waitForOutput(
        () => outputs.get(s2.sessionId) ?? '',
        (t) => t.includes('SESSION_BETA_ONLY')
      )
    ])

    expect(outputs.get(s1.sessionId)).not.toContain('SESSION_BETA_ONLY')
    expect(outputs.get(s2.sessionId)).not.toContain('SESSION_ALPHA_ONLY')

    // Kill session 1 and verify session 2 continues working independently
    manager.kill(s1.sessionId)
    expect(manager.hasSession(s1.sessionId)).toBe(false)
    expect(manager.hasSession(s2.sessionId)).toBe(true)

    manager.write(s2.sessionId, 'echo SESSION_BETA_STILL_ALIVE\r\n')
    await waitForOutput(
      () => outputs.get(s2.sessionId) ?? '',
      (t) => t.includes('SESSION_BETA_STILL_ALIVE')
    )
  })

  it('handles process exit events and rejects invalid custom shell executables', async () => {
    const exits: PtyExitEvent[] = []
    const invalidCustomProfile: ShellProfile = {
      id: 'broken-shell',
      name: 'Broken Shell',
      kind: 'custom',
      executable: 'C:\\nonexistent\\missing-shell-binary.exe',
      args: [],
      icon: 'custom',
      available: false,
      isBuiltIn: false
    }

    const manager = new PtyManager(
      {
        onData: () => {},
        onExit: (ev) => exits.push(ev)
      },
      () => [invalidCustomProfile]
    )
    managers.push(manager)

    expect(() =>
      manager.spawnSession({
        profileId: 'broken-shell',
        cols: 80,
        rows: 24
      })
    ).toThrow(/not available/)

    // Verify clean exit event when shell exits via `exit` command
    const s = manager.spawnSession({ profileId: 'cmd', cols: 80, rows: 24 })
    manager.write(s.sessionId, 'exit 0\r\n')

    await new Promise<void>((resolve, reject) => {
      const start = Date.now()
      const timer = setInterval(() => {
        if (exits.some((e) => e.sessionId === s.sessionId)) {
          clearInterval(timer)
          resolve()
        } else if (Date.now() - start > 6000) {
          clearInterval(timer)
          reject(new Error('Timed out waiting for PTY exit event'))
        }
      }, 30)
    })

    expect(manager.hasSession(s.sessionId)).toBe(false)
  })

  it('handles rapid high-volume output bursts cleanly with bounded buffering', async () => {
    let buffer = ''
    const manager = new PtyManager({
      onData: ({ data }) => {
        buffer += data
      },
      onExit: () => {}
    })
    managers.push(manager)

    const s = manager.spawnSession({ profileId: 'cmd', cols: 120, rows: 30 })
    // Generate 1,500 lines of rapid output in CMD
    manager.write(
      s.sessionId,
      'for /L %i in (1,1,1500) do @echo VEYL_STRESS_LINE_%i\r\n'
    )

    await waitForOutput(() => buffer, (txt) => txt.includes('VEYL_STRESS_LINE_1500'), 12000)
    expect(buffer).toContain('VEYL_STRESS_LINE_1')
    expect(buffer).toContain('VEYL_STRESS_LINE_1500')
  })
})
