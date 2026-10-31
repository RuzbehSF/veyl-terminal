import { describe, expect, it } from 'vitest'
import { SshServerSchema, migrateAndValidateSettings } from '@shared/schemas/settings.schema'
import { getAllProfiles } from '../../src/main/terminal/ShellProfiles'

const server = { id: 'ssh-test-1', name: 'Home', host: 'example.com', username: 'alice', port: 2222, identityFile: 'C:\\Users\\alice\\.ssh\\id key', color: '#aabbcc', icon: 'server' as const }

describe('SSH servers', () => {
  it('migrates existing settings and persists validated server data', () => {
    expect(migrateAndValidateSettings({ theme: 'tokyo' }).sshServers).toEqual([])
    expect(migrateAndValidateSettings({ sshServers: [server] }).sshServers).toEqual([server])
    expect(SshServerSchema.safeParse({ ...server, host: '-oProxyCommand=bad' }).success).toBe(false)
    expect(SshServerSchema.safeParse({ ...server, host: 'example.com;bad' }).success).toBe(false)
    expect(SshServerSchema.safeParse({ ...server, port: 65536 }).success).toBe(false)
  })
  it('constructs separate OpenSSH arguments without a shell command', () => {
    const profile = getAllProfiles([], [server]).find((p) => p.id === server.id)
    expect(profile?.args).toEqual(['-p', '2222', '-l', 'alice', '-i', server.identityFile, 'example.com'])
    expect(profile?.executable.toLowerCase()).toContain('ssh.exe')
  })
})
