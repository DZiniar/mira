import { randomBytes, randomUUID } from 'node:crypto'
import { db } from './db'

export type ChatRole = 'user' | 'assistant'

export type ChatThreadSummary = {
  id: string
  title: string
  preview: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export type ChatThreadMessage = {
  id: string
  role: ChatRole
  content: string
  createdAt: number
}

export type ChatThreadDetail = ChatThreadSummary & {
  messages: ChatThreadMessage[]
}

/** Number of characters kept in the list preview of the last message. */
const PREVIEW_LENGTH = 160

/**
 * Creates the conversation tables. Kept separate from the Better Auth
 * migration: auth owns its own schema, chat owns this one.
 */
export function initChatSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_threads (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS chat_threads_user_updated
      ON chat_threads (user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL REFERENCES chat_threads (id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS chat_messages_thread_created
      ON chat_messages (thread_id, created_at);

    CREATE TABLE IF NOT EXISTS chat_shares (
      token TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL UNIQUE
        REFERENCES chat_threads (id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL
    );
  `)
}

type ThreadRow = {
  id: string
  title: string
  preview: string | null
  created_at: number
  updated_at: number
  message_count: number
}

type MessageRow = {
  id: string
  role: ChatRole
  content: string
  created_at: number
}

function toSummary(row: ThreadRow): ChatThreadSummary {
  return {
    id: row.id,
    title: row.title,
    preview: (row.preview ?? '').slice(0, PREVIEW_LENGTH),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount: row.message_count,
  }
}

function toMessage(row: MessageRow): ChatThreadMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
  }
}

/** A short conversation name taken from its first user message. */
export function titleFromMessage(message: string): string {
  const oneLine = message.replace(/\s+/g, ' ').trim()
  if (oneLine.length <= 60) return oneLine
  return `${oneLine.slice(0, 57).trimEnd()}…`
}

/** Newest conversations first, with a preview of the last message. */
export function listChatThreads(
  userId: string,
  limit = 50,
): ChatThreadSummary[] {
  const rows = db
    .prepare(
      `SELECT t.id, t.title, t.created_at, t.updated_at,
              (SELECT m.content FROM chat_messages m
                WHERE m.thread_id = t.id
                ORDER BY m.created_at DESC, m.rowid DESC
                LIMIT 1) AS preview,
              (SELECT COUNT(*) FROM chat_messages m
                WHERE m.thread_id = t.id) AS message_count
         FROM chat_threads t
        WHERE t.user_id = ?
        ORDER BY t.updated_at DESC
        LIMIT ?`,
    )
    .all(userId, limit) as ThreadRow[]

  return rows.map(toSummary)
}

function getThreadDetail(threadId: string): ChatThreadDetail | null {
  const row = db
    .prepare(
      `SELECT t.id, t.title, t.created_at, t.updated_at,
              (SELECT COUNT(*) FROM chat_messages m
                WHERE m.thread_id = t.id) AS message_count,
              (SELECT m.content FROM chat_messages m
                WHERE m.thread_id = t.id
                ORDER BY m.created_at DESC, m.rowid DESC
                LIMIT 1) AS preview
         FROM chat_threads t
        WHERE t.id = ?`,
    )
    .get(threadId) as ThreadRow | undefined

  if (!row) return null

  const messages = db
    .prepare(
      `SELECT id, role, content, created_at
         FROM chat_messages
        WHERE thread_id = ?
        ORDER BY created_at ASC, rowid ASC`,
    )
    .all(threadId) as MessageRow[]

  return { ...toSummary(row), messages: messages.map(toMessage) }
}

/** One conversation with all of its messages; `null` if it is not the user's. */
export function getChatThread(
  userId: string,
  threadId: string,
): ChatThreadDetail | null {
  const owned = db
    .prepare('SELECT id FROM chat_threads WHERE id = ? AND user_id = ?')
    .get(threadId, userId)
  if (!owned) return null
  return getThreadDetail(threadId)
}

/**
 * Public read-only link to a conversation. One link per thread: creating it
 * again returns the existing token, so a shared URL never changes.
 */
export function createChatShare(
  userId: string,
  threadId: string,
): string | null {
  const owned = db
    .prepare('SELECT id FROM chat_threads WHERE id = ? AND user_id = ?')
    .get(threadId, userId)
  if (!owned) return null

  const existing = db
    .prepare('SELECT token FROM chat_shares WHERE thread_id = ?')
    .get(threadId) as { token: string } | undefined
  if (existing) return existing.token

  const token = randomBytes(18).toString('base64url')
  db.prepare(
    `INSERT INTO chat_shares (token, thread_id, created_at)
     VALUES (?, ?, ?)`,
  ).run(token, threadId, Date.now())

  return token
}

/** Conversation behind a public share token, with no owner check. */
export function getSharedChatThread(token: string): ChatThreadDetail | null {
  const share = db
    .prepare('SELECT thread_id FROM chat_shares WHERE token = ?')
    .get(token) as { thread_id: string } | undefined
  if (!share) return null
  return getThreadDetail(share.thread_id)
}

export function createChatThread(
  userId: string,
  title: string,
): ChatThreadSummary {
  const id = randomUUID()
  const now = Date.now()

  db.prepare(
    `INSERT INTO chat_threads (id, user_id, title, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(id, userId, title, now, now)

  return {
    id,
    title,
    preview: '',
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
  }
}

/** Appends a message and bumps the conversation to the top of the list. */
export function addChatMessage(
  threadId: string,
  role: ChatRole,
  content: string,
): ChatThreadMessage {
  const message: ChatThreadMessage = {
    id: randomUUID(),
    role,
    content,
    createdAt: Date.now(),
  }

  const insert = db.transaction(() => {
    db.prepare(
      `INSERT INTO chat_messages (id, thread_id, role, content, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      message.id,
      threadId,
      message.role,
      message.content,
      message.createdAt,
    )
    db.prepare('UPDATE chat_threads SET updated_at = ? WHERE id = ?').run(
      message.createdAt,
      threadId,
    )
  })
  insert()

  return message
}
