import { useSyncExternalStore } from 'react'

/**
 * Where the name of a new conversation comes from. `prompt` uses the first 60
 * characters of the first message; `agent` asks the live model for a short
 * title. Stored per browser and sent with the first message, so the API can
 * generate the title while the reply streams.
 */
export type ChatTitleMode = 'prompt' | 'agent'

const storageKey = 'mira.chat-title-mode'

function readMode(): ChatTitleMode {
  try {
    return localStorage.getItem(storageKey) === 'agent' ? 'agent' : 'prompt'
  } catch {
    return 'prompt'
  }
}

let mode: ChatTitleMode = readMode()
const listeners = new Set<() => void>()

export function getChatTitleMode(): ChatTitleMode {
  return mode
}

export function setChatTitleMode(next: ChatTitleMode): void {
  if (next === mode) return
  mode = next
  try {
    localStorage.setItem(storageKey, next)
  } catch {
    // Storage can be unavailable; the choice still holds for this page.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useChatTitleMode(): ChatTitleMode {
  return useSyncExternalStore(subscribe, getChatTitleMode, () => 'prompt')
}
