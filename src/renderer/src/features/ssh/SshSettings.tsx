import React, { useState } from 'react'
import { Cloud, Server, Shield, Plus, Pencil, Trash2, Plug } from 'lucide-react'
import { SshServerSchema } from '@shared/schemas/settings.schema'
import type { SshServer } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { generateUiId } from '../../utils/splitTree'

export const ServerIcon: React.FC<{ server: SshServer; size?: number }> = ({ server, size = 14 }) => {
  const Icon = server.icon === 'cloud' ? Cloud : server.icon === 'shield' ? Shield : Server
  return <Icon size={size} style={{ color: server.color }} />
}

export const SshSettings: React.FC = () => {
  const settings = useAppStore((s) => s.settings)
  const profiles = useAppStore((s) => s.profiles)
  const createTab = useAppStore((s) => s.createTab)
  const setOpen = useAppStore((s) => s.setSettingsModalOpen)
  const [draft, setDraft] = useState<SshServer | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inputClass = 'w-full px-3 py-2 rounded-lg bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none focus:border-[var(--veyl-accent)]'
  const saveServers = async (servers: SshServer[]): Promise<boolean> => {
    setBusy(true); setError('')
    try {
      const current = useAppStore.getState().settings
      const saved = await window.veyl.settings.save({ ...current, sshServers: servers })
      useAppStore.setState({ settings: saved })
      await useAppStore.getState().refreshProfiles()
      return true
    } catch {
      setError('Could not save servers. Please try again.')
      return false
    } finally { setBusy(false) }
  }
  const save = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const parsed = SshServerSchema.safeParse(draft)
    if (!parsed.success) { setError('Check the server name, host, user, port, and key path.'); return }
    const server = parsed.data
    const list = settings.sshServers.some((s) => s.id === server.id)
      ? settings.sshServers.map((s) => s.id === server.id ? server : s)
      : [...settings.sshServers, server]
    if (await saveServers(list)) setDraft(null)
  }
  return <div className="space-y-4">
    <div className="flex items-center justify-between gap-3"><div><h3 className="text-xs font-semibold">SSH Servers</h3><p className="text-[11px] text-[var(--veyl-text-muted)]">Connect with Windows OpenSSH. Passwords and host keys are handled by SSH.</p></div>
      <button type="button" onClick={() => { setError(''); setDraft({ id: generateUiId('ssh'), name: '', host: '', username: '', port: 22, identityFile: '', color: '#8B7CF6', icon: 'server' }) }} className="flex items-center gap-1 px-3 py-2 bg-[var(--veyl-accent)] text-white rounded text-xs"><Plus size={13}/> Add Server</button></div>
    {error && <p role="alert" className="text-xs text-[var(--veyl-error)]">{error}</p>}
    {draft && <form onSubmit={(e) => void save(e)} className="p-4 rounded-xl bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs">Name<input className={inputClass} required maxLength={120} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })}/></label>
        <label className="text-xs">Host<input className={inputClass} required placeholder="example.com or 192.0.2.1" value={draft.host} onChange={(e) => setDraft({ ...draft, host: e.target.value })}/></label>
        <label className="text-xs">Username (optional)<input className={inputClass} value={draft.username} onChange={(e) => setDraft({ ...draft, username: e.target.value })}/></label>
        <label className="text-xs">Port<input className={inputClass} type="number" min={1} max={65535} required value={draft.port} onChange={(e) => setDraft({ ...draft, port: Number(e.target.value) })}/></label>
      </div>
      <label className="block text-xs">Private key path (optional)<input className={inputClass} value={draft.identityFile} onChange={(e) => setDraft({ ...draft, identityFile: e.target.value })} placeholder="C:\Users\you\.ssh\id_ed25519"/></label>
      <div className="flex gap-4"><label className="text-xs">Color <input type="color" aria-label="Server color" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })}/></label><label className="text-xs">Icon <select className={inputClass} value={draft.icon} onChange={(e) => setDraft({ ...draft, icon: e.target.value as SshServer['icon'] })}><option value="server">Server</option><option value="cloud">Cloud</option><option value="shield">Shield</option></select></label></div>
      <div className="flex justify-end gap-2"><button type="button" onClick={() => setDraft(null)} className="px-3 py-2 text-xs">Cancel</button><button type="submit" disabled={busy} className="px-3 py-2 rounded bg-[var(--veyl-accent)] text-white text-xs">Save Server</button></div>
    </form>}
    {settings.sshServers.length === 0 && !draft && <p className="text-xs text-[var(--veyl-text-muted)]">No servers saved yet. Add one to connect quickly.</p>}
    {settings.sshServers.map((server) => {
      const available = profiles.find((p) => p.id === server.id)?.available
      return <div key={server.id} className="flex items-center gap-3 p-3 rounded-lg border border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]">
        <ServerIcon server={server} size={18}/><div className="flex-1 min-w-0"><div className="text-xs font-semibold truncate">{server.name}</div><div className="text-[11px] text-[var(--veyl-text-muted)] truncate">{server.username ? `${server.username}@` : ''}{server.host}:{server.port}</div></div>
        <button type="button" disabled={!available || busy} title={available ? 'Connect' : 'Windows OpenSSH client not found'} onClick={() => { createTab(server.id); setOpen(false) }} className="px-2 py-1 rounded bg-[var(--veyl-accent)] text-white text-xs disabled:opacity-40 flex items-center gap-1"><Plug size={12}/> Connect</button>
        <button type="button" aria-label={`Edit ${server.name}`} onClick={() => { setError(''); setDraft({ ...server }) }}><Pencil size={14}/></button>
        <button type="button" aria-label={`Delete ${server.name}`} disabled={busy} onClick={() => { if (window.confirm(`Delete server “${server.name}”?`)) void saveServers(settings.sshServers.filter((s) => s.id !== server.id)) }}><Trash2 size={14}/></button>
      </div>
    })}
  </div>
}
