import { randomBytes, randomUUID } from 'node:crypto'
import { db } from './db'

export type ChatRole = 'user' | 'assistant'

/**
 * A chart the agent attaches to a reply. The shapes mirror the Analytics page:
 * KPI tiles, bar/line time series and a topic donut. The frontend renders them
 * with MUI X Charts; the API only stores and streams them.
 */
export type ChatChartKpiItem = {
  label: string
  value: string
  delta?: number
  deltaUnit?: string
  /** When false, a falling number is good, as for response time. */
  positiveIsGood?: boolean
}

export type ChatChartSeries = {
  label: string
  values: number[]
}

export type ChatChartSlice = {
  label: string
  value: number
}

export type ChatChart =
  | { kind: 'kpi'; title?: string; items: ChatChartKpiItem[] }
  | {
      kind: 'bar' | 'line'
      title: string
      subtitle?: string
      labels: string[]
      series: ChatChartSeries[]
    }
  | { kind: 'pie'; title: string; subtitle?: string; slices: ChatChartSlice[] }

/**
 * A chart placed inside the reply text: `after` is the number of characters
 * that came before it, so the order of prose and charts survives a reload.
 */
export type ChatChartPlacement = {
  chart: ChatChart
  after: number
}

export type ChatThreadSummary = {
  id: string
  title: string
  /** Marketplace agent picked for the conversation; `null` for the default. */
  agentId: string | null
  preview: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export type ChatThreadMessage = {
  id: string
  role: ChatRole
  content: string
  /** Charts attached to an assistant reply, in reading order. */
  charts: ChatChartPlacement[]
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
      agent_id TEXT,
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
      charts TEXT,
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

  // Databases created before replies could carry charts get the column added
  // in place; SQLite has no `ADD COLUMN IF NOT EXISTS`.
  const messageColumns = db
    .prepare('PRAGMA table_info(chat_messages)')
    .all() as { name: string }[]
  if (!messageColumns.some((column) => column.name === 'charts')) {
    db.exec('ALTER TABLE chat_messages ADD COLUMN charts TEXT')
  }

  // Older conversations predate the agent picker and fall back to the default.
  const threadColumns = db
    .prepare('PRAGMA table_info(chat_threads)')
    .all() as { name: string }[]
  if (!threadColumns.some((column) => column.name === 'agent_id')) {
    db.exec('ALTER TABLE chat_threads ADD COLUMN agent_id TEXT')
  }
}

type ThreadRow = {
  id: string
  title: string
  agent_id: string | null
  preview: string | null
  created_at: number
  updated_at: number
  message_count: number
}

type MessageRow = {
  id: string
  role: ChatRole
  content: string
  charts: string | null
  created_at: number
}

/** Stored charts are JSON; a damaged value must not break the conversation. */
function parseChartPlacements(raw: string | null): ChatChartPlacement[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as ChatChartPlacement[]) : []
  } catch {
    return []
  }
}

function toSummary(row: ThreadRow): ChatThreadSummary {
  return {
    id: row.id,
    title: row.title,
    agentId: row.agent_id ?? null,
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
    charts: parseChartPlacements(row.charts),
    createdAt: row.created_at,
  }
}

/** A short conversation name taken from its first user message. */
export function titleFromMessage(message: string): string {
  const oneLine = message.replace(/\s+/g, ' ').trim()
  if (oneLine.length <= 60) return oneLine
  return `${oneLine.slice(0, 57).trimEnd()}…`
}

export type UsagePeriod = '7d' | '30d' | '90d'

export type UsageBucket = 'day' | 'week'

export type UsageSeriesPoint = {
  /** Start of the bucket, in milliseconds. */
  start: number
  sent: number
  received: number
  conversations: number
}

export type UserUsageStats = {
  period: UsagePeriod
  bucket: UsageBucket
  conversations: number
  messages: number
  replies: number
  activeDays: number
  conversationsDelta: number
  messagesDelta: number
  /** Change in messages per conversation, in messages. */
  avgLengthDelta: number
  activeDaysDelta: number
  lastActivity: number | null
  series: UsageSeriesPoint[]
}

const DAY = 24 * 60 * 60 * 1000

const usagePeriodDays: Record<UsagePeriod, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
}

function startOfDay(time: number): number {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/** Monday, 00:00 local time, for the week the timestamp falls in. */
function startOfWeek(time: number): number {
  const date = new Date(startOfDay(time))
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
  return date.getTime()
}

/** Relative change in percent, with a zero-safe fallback. */
function percentDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0
  return Math.round(((current - previous) / previous) * 100)
}

type UsageMessageRow = {
  role: ChatRole
  created_at: number
}

/**
 * Personal activity behind the Usage page, counted from the chat history.
 * The series covers exactly the selected period: the first and last week
 * bucket may be partial when the period does not start on a Monday.
 */
export function getUserUsageStats(
  userId: string,
  period: UsagePeriod = '30d',
): UserUsageStats {
  const now = Date.now()
  const days = usagePeriodDays[period]
  const bucket: UsageBucket = days === 7 ? 'day' : 'week'

  const periodStart = startOfDay(now) - (days - 1) * DAY
  const previousStart = periodStart - days * DAY
  const firstBucketStart =
    bucket === 'day' ? periodStart : startOfWeek(periodStart)
  const bucketSize = bucket === 'day' ? DAY : 7 * DAY
  const bucketCount = Math.max(
    1,
    Math.ceil((now - firstBucketStart) / bucketSize),
  )

  const series: UsageSeriesPoint[] = Array.from(
    { length: bucketCount },
    (_, index) => ({
      start: firstBucketStart + index * bucketSize,
      sent: 0,
      received: 0,
      conversations: 0,
    }),
  )

  const rows = db
    .prepare(
      `SELECT m.role, m.created_at
         FROM chat_messages m
         JOIN chat_threads t ON t.id = m.thread_id
        WHERE t.user_id = ? AND m.created_at >= ?`,
    )
    .all(userId, previousStart) as UsageMessageRow[]

  const threads = db
    .prepare(
      'SELECT created_at FROM chat_threads WHERE user_id = ? AND created_at >= ?',
    )
    .all(userId, previousStart) as { created_at: number }[]

  const bucketIndex = (time: number) =>
    Math.min(
      bucketCount - 1,
      Math.max(0, Math.floor((time - firstBucketStart) / bucketSize)),
    )

  let conversations = 0
  let messages = 0
  let replies = 0
  let previousConversations = 0
  let previousMessages = 0
  const activeDayKeys = new Set<number>()
  const previousDayKeys = new Set<number>()

  for (const thread of threads) {
    if (thread.created_at >= periodStart) {
      conversations += 1
      series[bucketIndex(thread.created_at)].conversations += 1
    } else {
      previousConversations += 1
    }
  }

  for (const row of rows) {
    if (row.created_at < periodStart) {
      previousMessages += 1
      previousDayKeys.add(startOfDay(row.created_at))
      continue
    }

    messages += 1
    if (row.role === 'assistant') replies += 1
    activeDayKeys.add(startOfDay(row.created_at))

    const point = series[bucketIndex(row.created_at)]
    if (row.role === 'assistant') point.received += 1
    else point.sent += 1
  }

  const previousAvgLength =
    previousConversations > 0 ? previousMessages / previousConversations : 0
  const avgLength = conversations > 0 ? messages / conversations : 0
  const activity = db
    .prepare('SELECT MAX(updated_at) AS last FROM chat_threads WHERE user_id = ?')
    .get(userId) as { last: number | null }

  return {
    period,
    bucket,
    conversations,
    messages,
    replies,
    activeDays: activeDayKeys.size,
    conversationsDelta: percentDelta(conversations, previousConversations),
    messagesDelta: percentDelta(messages, previousMessages),
    avgLengthDelta: Math.round((avgLength - previousAvgLength) * 10) / 10,
    activeDaysDelta: activeDayKeys.size - previousDayKeys.size,
    lastActivity: activity.last,
    series,
  }
}

/** Newest conversations first, with a preview of the last message. */
export function listChatThreads(
  userId: string,
  limit = 50,
): ChatThreadSummary[] {
  const rows = db
    .prepare(
      `SELECT t.id, t.title, t.agent_id, t.created_at, t.updated_at,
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
      `SELECT t.id, t.title, t.agent_id, t.created_at, t.updated_at,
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
      `SELECT id, role, content, charts, created_at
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
  agentId: string | null = null,
): ChatThreadSummary {
  const id = randomUUID()
  const now = Date.now()

  db.prepare(
    `INSERT INTO chat_threads (id, user_id, title, agent_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, title, agentId, now, now)

  return {
    id,
    title,
    agentId,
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
  charts: ChatChartPlacement[] = [],
): ChatThreadMessage {
  const message: ChatThreadMessage = {
    id: randomUUID(),
    role,
    content,
    charts,
    createdAt: Date.now(),
  }

  const insert = db.transaction(() => {
    db.prepare(
      `INSERT INTO chat_messages
         (id, thread_id, role, content, charts, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      message.id,
      threadId,
      message.role,
      message.content,
      charts.length > 0 ? JSON.stringify(charts) : null,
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
