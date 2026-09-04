const apiBase = import.meta.env.VITE_API_URL ?? ''

/**
 * Minimal chat transport: posts the user message and yields the decoded reply
 * text as it arrives. The backend answers with a plain text stream, so there is
 * no protocol to parse yet.
 */
export async function* streamChatReply(
  message: string,
  signal: AbortSignal,
): AsyncGenerator<string> {
  const response = await fetch(`${apiBase}/api/chat/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
    credentials: 'include',
    signal,
  })

  if (!response.ok || !response.body) {
    throw new Error(`Chat request failed: ${response.status}`)
  }

  const reader = response.body
    .pipeThrough(new TextDecoderStream())
    .getReader()

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      if (value) yield value
    }
  } finally {
    reader.releaseLock()
  }
}
