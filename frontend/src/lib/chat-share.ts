import type { ChatThreadDetail } from './chat-threads'

const apiBase = import.meta.env.VITE_API_URL ?? ''

/**
 * Public link for a conversation. The API keeps one token per thread, so
 * sharing the same chat again returns the link the user already sent.
 */
export async function createChatShareLink(threadId: string): Promise<string> {
  const response = await fetch(
    `${apiBase}/api/chat/threads/${encodeURIComponent(threadId)}/share`,
    { method: 'POST', credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Share request failed: ${response.status}`)
  }

  const payload = (await response.json()) as { token: string }
  return `${window.location.origin}/share/${payload.token}`
}

/** Read-only conversation behind a share token; no session needed. */
export async function fetchSharedChatThread(
  token: string,
): Promise<ChatThreadDetail> {
  const response = await fetch(
    `${apiBase}/api/shared/${encodeURIComponent(token)}`,
  )

  if (!response.ok) {
    throw new Error(`Shared chat request failed: ${response.status}`)
  }
  return response.json() as Promise<ChatThreadDetail>
}

function exportFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'mira-conversation'}.md`
}

/** Downloads the Markdown transcript the API builds for a conversation. */
export async function downloadChatExport(
  threadId: string,
  title: string,
): Promise<void> {
  const response = await fetch(
    `${apiBase}/api/chat/threads/${encodeURIComponent(threadId)}/export`,
    { credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Export request failed: ${response.status}`)
  }

  const markdown = await response.text()
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = exportFilename(title)
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}
