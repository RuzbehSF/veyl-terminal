import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { safeStorage } from 'electron'
import type { AiQueryRequest, AiQueryResponse, AiSettings, ShellKind } from '@shared/types'

export class AiService {
  private readonly secretFilePath: string
  private memoryFallbackKey: string | null = null

  constructor(storageDir: string) {
    mkdirSync(storageDir, { recursive: true })
    this.secretFilePath = join(storageDir, 'veyl-ai-secret.bin')
  }

  public hasApiKey(): boolean {
    if (this.memoryFallbackKey && this.memoryFallbackKey.length > 0) {
      return true
    }
    return existsSync(this.secretFilePath)
  }

  public setApiKey(apiKey: string): boolean {
    const trimmed = apiKey.trim()
    if (!trimmed) {
      return this.clearApiKey()
    }
    try {
      if (safeStorage.isEncryptionAvailable()) {
        const encrypted = safeStorage.encryptString(trimmed)
        writeFileSync(this.secretFilePath, encrypted)
        this.memoryFallbackKey = null
        return true
      }
    } catch {
      // Fall back to session-only memory storage if OS encryption is unavailable
    }
    this.memoryFallbackKey = trimmed
    return true
  }

  public clearApiKey(): boolean {
    this.memoryFallbackKey = null
    try {
      if (existsSync(this.secretFilePath)) {
        unlinkSync(this.secretFilePath)
      }
    } catch {
      // Ignore delete error
    }
    return true
  }

  private getApiKey(): string | null {
    if (this.memoryFallbackKey) {
      return this.memoryFallbackKey
    }
    if (!existsSync(this.secretFilePath)) {
      return null
    }
    try {
      if (safeStorage.isEncryptionAvailable()) {
        const encrypted = readFileSync(this.secretFilePath)
        return safeStorage.decryptString(encrypted)
      }
    } catch {
      return null
    }
    return null
  }

  private buildSystemPrompt(shellKind: ShellKind, task: AiQueryRequest['task']): string {
    const shellName =
      shellKind === 'pwsh'
        ? 'PowerShell 7 (pwsh.exe on Windows)'
        : shellKind === 'powershell'
          ? 'Windows PowerShell 5.1 (powershell.exe on Windows)'
          : shellKind === 'cmd'
            ? 'Windows Command Prompt (cmd.exe)'
            : shellKind === 'wsl'
              ? 'WSL Linux Bash'
              : 'Windows Terminal Shell'

    return [
      `You are the Veyl Terminal Assistant, a concise, accurate CLI expert for ${shellName}.`,
      `Current task mode: ${task}.`,
      'When suggesting a shell command, place the primary executable command inside a single fenced code block (```powershell, ```cmd, or ```sh) so the user can review and insert it safely.',
      'Keep explanations brief, practical, and accurate. Highlight any destructive flags clearly.'
    ].join('\n')
  }

  private extractFirstCodeBlock(markdown: string): string | undefined {
    const match = markdown.match(/```(?:powershell|pwsh|cmd|batch|bash|sh|shell|zsh)?\r?\n([\s\S]*?)```/i)
    if (match?.[1]) {
      return match[1].trim()
    }
    return undefined
  }

  public async query(request: AiQueryRequest, aiSettings: AiSettings): Promise<AiQueryResponse> {
    if (!aiSettings.enabled) {
      throw new Error('AI Assistant is disabled. Enable it in Settings → AI first.')
    }

    const apiKey = this.getApiKey()
    if (!apiKey) {
      throw new Error('No API key configured. Enter your API key in Settings → AI.')
    }

    const systemPrompt = this.buildSystemPrompt(request.shellKind, request.task)
    const userMessage = request.selectedContext
      ? `${request.prompt}\n\nSelected terminal context:\n\`\`\`\n${request.selectedContext}\n\`\`\``
      : request.prompt

    const baseUrl = aiSettings.baseUrl.replace(/\/+$/, '')

    if (aiSettings.provider === 'anthropic') {
      const response = await fetch(`${baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: aiSettings.model,
          max_tokens: 1024,
          system: systemPrompt,
          messages: [{ role: 'user', content: userMessage }]
        })
      })

      if (!response.ok) {
        const errText = await response.text().catch(() => response.statusText)
        throw new Error(`AI provider returned ${response.status}: ${errText.slice(0, 240)}`)
      }

      const data = (await response.json()) as {
        content?: Array<{ type: string; text?: string }>
      }
      const text = data.content?.find((c) => c.type === 'text')?.text ?? ''
      return {
        content: text,
        suggestedCommand: this.extractFirstCodeBlock(text),
        explanation: text,
        model: aiSettings.model
      }
    }

    if (aiSettings.provider === 'gemini') {
      const endpoint = `${baseUrl}/models/${encodeURIComponent(aiSettings.model)}:generateContent?key=${encodeURIComponent(apiKey)}`
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userMessage }] }]
        })
      })

      if (!response.ok) {
        const errText = await response.text().catch(() => response.statusText)
        throw new Error(`AI provider returned ${response.status}: ${errText.slice(0, 240)}`)
      }

      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? ''
      return {
        content: text,
        suggestedCommand: this.extractFirstCodeBlock(text),
        explanation: text,
        model: aiSettings.model
      }
    }

    // Default: OpenAI-compatible Chat Completions endpoint
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: aiSettings.model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ]
      })
    })

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText)
      throw new Error(`AI provider returned ${response.status}: ${errText.slice(0, 240)}`)
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>
    }
    const text = data.choices?.[0]?.message?.content ?? ''

    return {
      content: text,
      suggestedCommand: this.extractFirstCodeBlock(text),
      explanation: text,
      model: aiSettings.model
    }
  }
}
