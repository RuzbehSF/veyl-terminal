import React, { useState, useMemo } from 'react'
import {
  Bookmark,
  Search,
  Plus,
  Copy,
  CornerDownLeft,
  Edit3,
  Trash2,
  X,
  Check
} from 'lucide-react'
import type { Snippet } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { insertTextIntoPane } from '../../utils/terminalRegistry'

export const SnippetsModal: React.FC = () => {
  const open = useAppStore((s) => s.snippetsModalOpen)
  const setOpen = useAppStore((s) => s.setSnippetsModalOpen)
  const snippets = useAppStore((s) => s.settings.snippets)
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const addSnippet = useAppStore((s) => s.addSnippet)
  const updateSnippet = useAppStore((s) => s.updateSnippet)
  const deleteSnippet = useAppStore((s) => s.deleteSnippet)

  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [creatingNew, setCreatingNew] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [commandDraft, setCommandDraft] = useState('')
  const [descDraft, setDescDraft] = useState('')
  const [tagsDraft, setTagsDraft] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const filteredSnippets = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return snippets
    return snippets.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.command.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
    )
  }, [snippets, search])

  if (!open) return null

  const activeTab = tabs.find((t) => t.id === activeTabId)

  const startCreate = (): void => {
    setCreatingNew(true)
    setEditingId(null)
    setNameDraft('')
    setCommandDraft('')
    setDescDraft('')
    setTagsDraft('')
  }

  const startEdit = (snip: Snippet): void => {
    setCreatingNew(false)
    setEditingId(snip.id)
    setNameDraft(snip.name)
    setCommandDraft(snip.command)
    setDescDraft(snip.description)
    setTagsDraft(snip.tags.join(', '))
  }

  const cancelForm = (): void => {
    setCreatingNew(false)
    setEditingId(null)
  }

  const handleSaveForm = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!nameDraft.trim() || !commandDraft.trim()) return
    const tags = tagsDraft
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)

    if (creatingNew) {
      await addSnippet({
        name: nameDraft,
        command: commandDraft,
        description: descDraft,
        tags
      })
    } else if (editingId) {
      await updateSnippet(editingId, {
        name: nameDraft.trim(),
        command: commandDraft,
        description: descDraft.trim(),
        tags
      })
    }
    cancelForm()
  }

  const handleInsert = (command: string): void => {
    if (activeTab) {
      insertTextIntoPane(activeTab.activePaneId, command)
      setOpen(false)
    }
  }

  const handleCopy = (snip: Snippet): void => {
    void navigator.clipboard.writeText(snip.command)
    setCopiedId(snip.id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div
      data-testid="snippets-modal-backdrop"
      onMouseDown={() => setOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
    >
      <div
        data-testid="snippets-modal-dialog"
        role="dialog"
        aria-modal="true"
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false) } }}
        aria-label="Saved Snippets"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl bg-[var(--veyl-surface-primary)] border border-[var(--veyl-border)] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Header */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/40">
          <div className="flex items-center gap-2.5">
            <Bookmark size={16} className="text-[var(--veyl-accent)]" />
            <div>
              <h2 className="text-sm font-semibold text-[var(--veyl-text-primary)]">
                Saved Snippets
              </h2>
              <p className="text-[11px] text-[var(--veyl-text-muted)]">
                Insert frequently used commands into the active terminal for review
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="new-snippet-button"
              onClick={startCreate}
              className="px-2.5 py-1.5 rounded-md text-xs font-medium bg-[var(--veyl-accent)] text-white hover:opacity-90 flex items-center gap-1.5 transition-opacity cursor-pointer"
            >
              <Plus size={13} />
              <span>New Snippet</span>
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-md text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Create / Edit Form */}
        {(creatingNew || editingId) && (
          <form
            data-testid="snippet-editor-form"
            onSubmit={(e) => void handleSaveForm(e)}
            className="p-4 border-b border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/60 space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[var(--veyl-text-secondary)] mb-1">
                  Snippet Name
                </label>
                <input
                  data-testid="snippet-name-input"
                  type="text"
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g., Check Port 8080"
                  className="w-full px-2.5 py-1.5 rounded-md bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none focus:border-[var(--veyl-accent)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--veyl-text-secondary)] mb-1">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  placeholder="git, docker, network"
                  className="w-full px-2.5 py-1.5 rounded-md bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none focus:border-[var(--veyl-accent)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--veyl-text-secondary)] mb-1">
                Shell Command
              </label>
              <textarea
                data-testid="snippet-command-input"
                required
                rows={2}
                value={commandDraft}
                onChange={(e) => setCommandDraft(e.target.value)}
                placeholder="netstat -ano | findstr :8080"
                className="w-full px-2.5 py-1.5 rounded-md bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs font-mono text-[var(--veyl-text-primary)] outline-none focus:border-[var(--veyl-accent)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--veyl-text-secondary)] mb-1">
                Description
              </label>
              <input
                type="text"
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                placeholder="Brief note about what this command does"
                className="w-full px-2.5 py-1.5 rounded-md bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] outline-none focus:border-[var(--veyl-accent)]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={cancelForm}
                className="px-3 py-1.5 rounded-md text-xs text-[var(--veyl-text-secondary)] hover:bg-[var(--veyl-surface-elevated)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="save-snippet-button"
                className="px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--veyl-accent)] text-white hover:opacity-90 cursor-pointer"
              >
                {creatingNew ? 'Add Snippet' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {/* Search Filter */}
        <div className="px-4 py-2.5 border-b border-[var(--veyl-border)] flex items-center gap-2">
          <Search size={14} className="text-[var(--veyl-text-muted)]" />
          <input
            autoFocus
            data-testid="snippets-search-input"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter snippets by name, command, or tag…"
            className="flex-1 bg-transparent text-xs text-[var(--veyl-text-primary)] placeholder-[var(--veyl-text-muted)] outline-none"
          />
        </div>

        {/* Snippets List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filteredSnippets.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--veyl-text-muted)]">
              No saved snippets match your search.
            </div>
          ) : (
            filteredSnippets.map((snip) => (
              <div
                key={snip.id}
                data-testid={`snippet-item-${snip.id}`}
                className="p-3 rounded-lg bg-[var(--veyl-surface-secondary)]/60 border border-[var(--veyl-border)] hover:border-[var(--veyl-accent)]/50 transition-colors flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--veyl-text-primary)]">
                        {snip.name}
                      </span>
                      {snip.tags.map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-secondary)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                    {snip.description && (
                      <p className="text-[11px] text-[var(--veyl-text-muted)] mt-0.5">
                        {snip.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleInsert(snip.command)}
                      title="Insert into active terminal (does not auto-execute)"
                      className="px-2 py-1 rounded bg-[var(--veyl-accent)]/15 hover:bg-[var(--veyl-accent)]/25 text-[var(--veyl-accent)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <CornerDownLeft size={11} />
                      <span>Insert</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(snip)}
                      title="Copy command"
                      className="p-1.5 rounded hover:bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
                    >
                      {copiedId === snip.id ? (
                        <Check size={12} className="text-[var(--veyl-success)]" />
                      ) : (
                        <Copy size={12} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(snip)}
                      title="Edit snippet"
                      className="p-1.5 rounded hover:bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-text-primary)] cursor-pointer"
                    >
                      <Edit3 size={12} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${snip.name}`}
                      onClick={() => void deleteSnippet(snip.id)}
                      title="Delete snippet"
                      className="p-1.5 rounded hover:bg-[var(--veyl-error)]/15 text-[var(--veyl-text-secondary)] hover:text-[var(--veyl-error)] cursor-pointer"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <pre className="px-2.5 py-1.5 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)]/70 font-mono text-[11px] text-[var(--veyl-text-primary)] overflow-x-auto">
                  {snip.command}
                </pre>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
