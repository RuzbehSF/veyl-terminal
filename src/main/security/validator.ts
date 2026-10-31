import type { IpcMainEvent, IpcMainInvokeEvent } from 'electron'

const SAFE_EXTERNAL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:'])

export function isSafeExternalUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    return false
  }
  try {
    const parsed = new URL(rawUrl)
    return SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol)
  } catch {
    return false
  }
}

export function isValidExecutableString(executable: string): boolean {
  if (!executable || typeof executable !== 'string') {
    return false
  }
  const trimmed = executable.trim()
  if (trimmed.length === 0 || trimmed.length > 512) {
    return false
  }
  // Reject null bytes, newlines, or command chaining metacharacters in executable path
  if (/[\0\r\n;&|`$<>]/.test(trimmed)) {
    return false
  }
  return true
}

export function validateIpcSender(event: IpcMainInvokeEvent | IpcMainEvent): boolean {
  const frame = event.senderFrame
  if (!frame) {
    return false
  }
  const url = frame.url
  if (!url) {
    return false
  }
  try {
    const parsed = new URL(url)
    if (parsed.protocol === 'file:') {
      return true
    }
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true
    }
    return false
  } catch {
    return false
  }
}

export function assertTrustedSender(event: IpcMainInvokeEvent | IpcMainEvent): void {
  if (!validateIpcSender(event)) {
    throw new Error('Untrusted IPC sender rejected by security boundary.')
  }
}
