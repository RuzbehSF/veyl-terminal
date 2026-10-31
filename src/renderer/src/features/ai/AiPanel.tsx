import React, { useState } from 'react'
import {
  Sparkles,
  Send,
  Trash2,
  X,
  Copy,
  CornerDownLeft,
  Settings,
  ShieldCheck,
  AlertCircle,
  Check
} from 'lucide-react'
import type { AiTaskKind } from '@shared/types'
import { useAppStore } from '../../stores/useAppStore'
import { getPaneSelection, insertTextIntoPane } from '../../utils/terminalRegistry'

export const AiPanel: React.FC = () => {
  const open = useAppStore((s) => s.aiPanelOpen)
  const setOpen = useAppStore((s) => s.setAiPanelOpen)
  const settings = useAppStore((s) => s.settings)
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const aiMessages = useAppStore((s) => s.aiMessages)
  const aiLoading = useAppStore((s) => s.aiLoading)
  const sendAiQuery = useAppStore((s) => s.sendAiQuery)
  const clearAiMessages = useAppStore((s) => s.clearAiMessages)
  const setSettingsModalOpen = useAppStore((s) => s.setSettingsModalOpen)

  const [task, setTask] = useState<AiTaskKind>('generate')
  const [prompt, setPrompt] = useState('')
  const [includeSelection, setIncludeSelection] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  if (!open) return null

  const activeTab = tabs.find((t) => t.id === activeTabId)
  const activePaneId = activeTab?.activePaneId ?? ''
  const selectedText = activePaneId ? getPaneSelection(activePaneId) : ''

  const handleSubmit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!prompt.trim() || aiLoading) return
    const currentPrompt = prompt.trim()
    const contextToSend = includeSelection && selectedText ? selectedText : undefined
    setPrompt('')
    await sendAiQuery(task, currentPrompt, contextToSend)
  }

  return (
    <aside
      data-testid="ai-side-panel"
      className="w-[min(20rem,45vw)] min-w-0 h-full bg-[var(--veyl-surface-primary)] border-l border-[var(--veyl-border)] flex flex-col shrink-0 select-none"
    >
      {/* Header */}
      <div className="h-9 px-3 flex items-center justify-between border-b border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/40">
        <div className="flex items-center gap-2">
          <Sparkles size={13} className="text-[var(--veyl-accent)]" />
          <span className="text-xs font-semibold text-[var(--veyl-text-primary)]">
            AI Assistant
          </span>
          <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-muted)]">
            Opt-in
          </span>
        </div>

        <div className="flex items-center gap-1">
          {aiMessages.length > 0 && (
            <button
              type="button"
              onClick={clearAiMessages}
              title="Clear conversation"
              className="p-1 rounded text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer"
            >
              <Trash2 size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true, 'ai')}
            title="AI Settings"
            className="p-1 rounded text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer"
          >
            <Settings size={12} />
          </button>
          <button
            type="button"
            aria-label="Close AI Panel"
            onClick={() => setOpen(false)}
            className="p-1 rounded text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-primary)] hover:bg-[var(--veyl-surface-secondary)] cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {/* Disabled Opt-In Notice */}
      {!settings.ai.enabled ? (
        <div className="flex-1 p-4 flex flex-col items-center justify-center text-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--veyl-surface-secondary)] border border-[var(--veyl-border)] flex items-center justify-center">
            <ShieldCheck size={18} className="text-[var(--veyl-accent)]" />
          </div>
          <div className="space-y-1">
            <h3 className="text-xs font-semibold text-[var(--veyl-text-primary)]">
              AI Assistant is Disabled by Default
            </h3>
            <p className="text-[11px] text-[var(--veyl-text-muted)] leading-relaxed">
              Veyl is 100% local-first. No terminal output or commands are ever sent externally
              unless you explicitly enable AI and configure your own provider key.
            </p>
          </div>
          <button
            type="button"
            data-testid="configure-ai-button"
            onClick={() => setSettingsModalOpen(true, 'ai')}
            className="px-3 py-1.5 rounded-md text-xs font-medium bg-[var(--veyl-accent)] text-white hover:opacity-90 transition-opacity cursor-pointer"
          >
            Configure AI in Settings
          </button>
        </div>
      ) : (
        <>
          {/* Task Mode Pills */}
          <div className="p-2 border-b border-[var(--veyl-border)] flex items-center gap-1 bg-[var(--veyl-surface-secondary)]/20">
            {(
              [
                { id: 'generate', label: 'Generate' },
                { id: 'explain', label: 'Explain' },
                { id: 'fix-error', label: 'Fix Error' }
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTask(t.id)}
                className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                  task === t.id
                    ? 'bg-[var(--veyl-surface-elevated)] text-[var(--veyl-text-primary)] border border-[var(--veyl-border)]'
                    : 'text-[var(--veyl-text-muted)] hover:text-[var(--veyl-text-secondary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Conversation History */}
          <div className="flex-1 overflow-y-auto p-3 space-y-3 select-text">
            {aiMessages.length === 0 ? (
              <div className="py-6 text-center space-y-2 text-[11px] text-[var(--veyl-text-muted)]">
                <p>Ask Veyl Assistant to generate or explain shell commands.</p>
                <div className="space-y-1 text-left pt-2">
                  {[
                    'Show all processes using port 3000',
                    'Find files larger than 100MB in current directory',
                    'Explain git rebase -i HEAD~3'
                  ].map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setPrompt(example)}
                      className="w-full px-2.5 py-1.5 rounded bg-[var(--veyl-surface-secondary)]/60 hover:bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-secondary)] text-left truncate block cursor-pointer"
                    >
                      &ldquo;{example}&rdquo;
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2.5 rounded-lg text-xs space-y-2 ${
                    msg.role === 'user'
                      ? 'bg-[var(--veyl-surface-secondary)] text-[var(--veyl-text-primary)] ml-4'
                      : msg.isError
                        ? 'bg-[var(--veyl-error)]/10 border border-[var(--veyl-error)]/30 text-[var(--veyl-error)]'
                        : 'bg-[var(--veyl-surface-elevated)]/70 border border-[var(--veyl-border)] text-[var(--veyl-text-primary)]'
                  }`}
                >
                  {msg.isError && (
                    <div className="flex items-center gap-1.5 font-medium">
                      <AlertCircle size={12} />
                      <span>Error</span>
                    </div>
                  )}
                  <div className="whitespace-pre-wrap leading-relaxed text-[11.5px]">
                    {msg.content}
                  </div>

                  {msg.suggestedCommand && (
                    <div className="pt-1 space-y-1.5">
                      <pre className="p-2 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] font-mono text-[11px] overflow-x-auto text-[var(--veyl-text-primary)]">
                        {msg.suggestedCommand}
                      </pre>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (activePaneId && msg.suggestedCommand) {
                              insertTextIntoPane(activePaneId, msg.suggestedCommand)
                            }
                          }}
                          title="Insert command into terminal input (requires Enter to run)"
                          className="flex-1 py-1 px-2 rounded bg-[var(--veyl-accent)]/20 hover:bg-[var(--veyl-accent)]/30 text-[var(--veyl-accent)] text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <CornerDownLeft size={11} />
                          <span>Insert Command</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.suggestedCommand) {
                              void navigator.clipboard.writeText(msg.suggestedCommand)
                              setCopiedId(msg.id)
                              setTimeout(() => setCopiedId(null), 1500)
                            }
                          }}
                          className="py-1 px-2 rounded bg-[var(--veyl-surface-secondary)] hover:bg-[var(--veyl-surface-primary)] text-[var(--veyl-text-secondary)] text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === msg.id ? <Check size={11} /> : <Copy size={11} />}
                          <span>Copy</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
            {aiLoading && (
              <div className="text-[11px] text-[var(--veyl-text-muted)] animate-pulse px-2">
                Generating response…
              </div>
            )}
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="p-2.5 border-t border-[var(--veyl-border)] bg-[var(--veyl-surface-secondary)]/30 space-y-2"
          >
            {selectedText && (
              <div className="p-2 rounded bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-[10.5px] space-y-1">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-[var(--veyl-text-secondary)] font-medium">
                    Include selected terminal text
                  </span>
                  <input
                    type="checkbox"
                    checked={includeSelection}
                    onChange={(e) => setIncludeSelection(e.target.checked)}
                    className="accent-[var(--veyl-accent)]"
                  />
                </label>
                {includeSelection && (
                  <pre className="max-h-14 overflow-y-auto font-mono text-[10px] text-[var(--veyl-text-muted)] truncate">
                    {selectedText.slice(0, 300)}
                  </pre>
                )}
              </div>
            )}

            <div className="flex items-end gap-1.5">
              <textarea
                data-testid="ai-prompt-input"
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void handleSubmit(e)
                  }
                }}
                placeholder="Describe a command or paste an error…"
                className="flex-1 px-2.5 py-1.5 rounded-md bg-[var(--veyl-app-bg)] border border-[var(--veyl-border)] text-xs text-[var(--veyl-text-primary)] placeholder-[var(--veyl-text-muted)] outline-none focus:border-[var(--veyl-accent)] resize-none"
              />
              <button
                type="submit"
                disabled={aiLoading || !prompt.trim()}
                className="p-2 rounded-md bg-[var(--veyl-accent)] text-white disabled:opacity-40 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Send size={13} />
              </button>
            </div>
            <p className="text-[10px] text-[var(--veyl-text-muted)]">
              Commands are never executed automatically. Review before pressing Enter.
            </p>
          </form>
        </>
      )}
    </aside>
  )
}
