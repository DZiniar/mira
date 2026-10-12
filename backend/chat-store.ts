import { randomBytes, randomUUID } from 'node:crypto'
import { db } from './db'
import { tokenCost } from './model-pricing'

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
  /** Name of a user-built agent, joined from `user_agents`; `null` for built-ins. */
  agentName: string | null
  /** Project the conversation belongs to; `null` for a standalone chat. */
  projectId: string | null
  preview: string
  createdAt: number
  updatedAt: number
  messageCount: number
}

export type ChatMessageRating = -1 | 0 | 1

export const chatReportReasons = [
  'incorrect',
  'harmful',
  'outdated',
  'other',
] as const

export type ChatReportReason = (typeof chatReportReasons)[number]

export type ChatThreadMessage = {
  id: string
  role: ChatRole
  content: string
  /** Charts attached to an assistant reply, in reading order. */
  charts: ChatChartPlacement[]
  /** Thumbs up (1), thumbs down (-1), or no rating yet (`null`). */
  rating: ChatMessageRating | null
  /** Whether the user has already sent a report for this reply. */
  reported: boolean
  createdAt: number
}

export type ChatThreadDetail = ChatThreadSummary & {
  messages: ChatThreadMessage[]
}

/**
 * Token counts the model reported for one reply, with the model that produced
 * them. Usage is billing data, so it is stored next to the message that caused
 * it rather than kept in the browser.
 */
export type ChatMessageUsage = {
  model: string
  inputTokens: number
  outputTokens: number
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
      project_id TEXT,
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

    -- Billing rows, one per assistant reply that reported model usage.
    CREATE TABLE IF NOT EXISTS chat_message_usage (
      message_id TEXT PRIMARY KEY
        REFERENCES chat_messages (id) ON DELETE CASCADE,
      thread_id TEXT NOT NULL
        REFERENCES chat_threads (id) ON DELETE CASCADE,
      model TEXT NOT NULL,
      input_tokens INTEGER NOT NULL,
      output_tokens INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS chat_message_usage_thread
      ON chat_message_usage (thread_id, created_at);

    -- One optional monthly spending cap per user, in cents so the limit is
    -- exact in storage. No row means no budget and no limit.
    CREATE TABLE IF NOT EXISTS user_budgets (
      user_id TEXT PRIMARY KEY,
      monthly_limit_cents INTEGER NOT NULL CHECK (monthly_limit_cents > 0),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    -- One row per reply that was rated or reported. Rating and report share a
    -- row so a thumbs down and a written report stay attached to each other.
    CREATE TABLE IF NOT EXISTS chat_message_feedback (
      message_id TEXT PRIMARY KEY
        REFERENCES chat_messages (id) ON DELETE CASCADE,
      thread_id TEXT NOT NULL
        REFERENCES chat_threads (id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      rating INTEGER CHECK (rating IN (-1, 1)),
      report_reason TEXT,
      report_comment TEXT,
      reported_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS chat_message_feedback_thread
      ON chat_message_feedback (thread_id, updated_at DESC);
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

  // Adjacency: conversations started before projects existed have no project.
  if (!threadColumns.some((column) => column.name === 'project_id')) {
    db.exec('ALTER TABLE chat_threads ADD COLUMN project_id TEXT')
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS chat_threads_project_updated
      ON chat_threads (project_id, updated_at DESC);
  `)
}

type ThreadRow = {
  id: string
  title: string
  agent_id: string | null
  agent_name: string | null
  project_id: string | null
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
  rating: ChatMessageRating | null
  reported: number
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
    agentName: row.agent_name ?? null,
    projectId: row.project_id ?? null,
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
    rating: row.rating === 1 || row.rating === -1 ? row.rating : null,
    reported: Boolean(row.reported),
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

/** Token spend of one model in the period, for the billing breakdown. */
export type UsageModelStats = {
  model: string
  inputTokens: number
  outputTokens: number
  replies: number
  /** Cost in USD of the input and output tokens, at the model's price. */
  costInput: number
  costOutput: number
  cost: number
}

export type BudgetStatus = 'unset' | 'ok' | 'warning' | 'exceeded'

/**
 * The user's monthly spending cap and where this calendar month stands
 * against it. `spent` always covers the current month, independent of the
 * `UsagePeriod` selected on the page.
 */
export type UserBudget = {
  /** Cap in USD, or null when the user has not set one. */
  limit: number | null
  spent: number
  remaining: number | null
  /** Spend as a share of the limit, rounded to a whole percent. */
  percent: number
  status: BudgetStatus
  /** Start of the current UTC month, in milliseconds. */
  periodStart: number
  /** Start of the next UTC month, in milliseconds. */
  periodEnd: number
}

export type UserUsageStats = {
  period: UsagePeriod
  bucket: UsageBucket
  conversations: number
  messages: number
  replies: number
  activeDays: number
  /** Null when the previous period was empty and the current one is not. */
  conversationsDelta: number | null
  messagesDelta: number | null
  /** Change in messages per conversation, in messages. */
  avgLengthDelta: number
  activeDaysDelta: number
  lastActivity: number | null
  series: UsageSeriesPoint[]
  /** Tokens the model reported in this period. */
  tokenInput: number
  tokenOutput: number
  tokenReplies: number
  /** Relative change against the previous period, in percent. */
  tokenInputDelta: number | null
  tokenOutputDelta: number | null
  /** Spend in USD, split by input and output tokens. */
  costInput: number
  costOutput: number
  cost: number
  /** Relative change in spend against the previous period, in percent. */
  costDelta: number | null
  /** Per-model split, largest spend first. */
  models: UsageModelStats[]
  /** Current calendar month against the user's cap. */
  budget: UserBudget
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

/**
 * Relative change in percent. A missing previous period has no percentage:
 * reporting "+100%" would present the first activity as growth. Null lets the
 * client show a neutral "New" instead.
 */
function percentDelta(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null
  return Math.round(((current - previous) / previous) * 100)
}

/** A budget is flagged once this share of the cap is spent. */
const BUDGET_WARNING_PERCENT = 80

/** First day of the current UTC month. Billing months do not depend on the browser. */
function startOfUtcMonth(time: number): number {
  const date = new Date(time)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1)
}

function startOfNextUtcMonth(time: number): number {
  const date = new Date(time)
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1)
}

function usagePeriodStart(period: UsagePeriod, now: number): number {
  return startOfDay(now) - (usagePeriodDays[period] - 1) * DAY
}

type BudgetRow = {
  monthly_limit_cents: number
}

/**
 * The user's cap and the current month's spend. Spend is always the calendar
 * month, so a 7-day Usage view still shows the number the cap applies to.
 */
export function getUserBudget(userId: string, now = Date.now()): UserBudget {
  const periodStart = startOfUtcMonth(now)
  const periodEnd = startOfNextUtcMonth(now)
  const rows = db
    .prepare(
      `SELECT u.model, u.input_tokens, u.output_tokens, u.created_at
         FROM chat_message_usage u
         JOIN chat_threads t ON t.id = u.thread_id
        WHERE t.user_id = ? AND u.created_at >= ? AND u.created_at < ?`,
    )
    .all(userId, periodStart, periodEnd) as UsageTokenRow[]
  const spent = rows.reduce(
    (sum, row) =>
      sum + tokenCost(row.model, row.input_tokens, row.output_tokens),
    0,
  )

  const row = db
    .prepare('SELECT monthly_limit_cents FROM user_budgets WHERE user_id = ?')
    .get(userId) as BudgetRow | undefined
  const limit = row ? row.monthly_limit_cents / 100 : null
  const percent = limit && limit > 0 ? Math.round((spent / limit) * 100) : 0
  const status: BudgetStatus =
    limit === null
      ? 'unset'
      : spent >= limit
        ? 'exceeded'
        : percent >= BUDGET_WARNING_PERCENT
          ? 'warning'
          : 'ok'

  return {
    limit,
    spent,
    remaining:
      limit === null ? null : Math.max(0, Math.round((limit - spent) * 100) / 100),
    percent,
    status,
    periodStart,
    periodEnd,
  }
}

/** Sets or clears the monthly cap and returns the fresh status. */
export function setUserBudget(
  userId: string,
  limit: number | null,
  now = Date.now(),
): UserBudget {
  if (limit === null) {
    db.prepare('DELETE FROM user_budgets WHERE user_id = ?').run(userId)
  } else {
    const cents = Math.round(limit * 100)
    db.prepare(
      `INSERT INTO user_budgets
         (user_id, monthly_limit_cents, created_at, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET
         monthly_limit_cents = excluded.monthly_limit_cents,
         updated_at = excluded.updated_at`,
    ).run(userId, cents, now, now)
  }
  return getUserBudget(userId, now)
}

export type UsageExportRow = {
  createdAt: number
  threadTitle: string
  model: string
  inputTokens: number
  outputTokens: number
  /** Cost in USD at the model's price. */
  cost: number
}

/** One row per billed reply in the period, oldest first, for the CSV export. */
export function listUsageExport(
  userId: string,
  period: UsagePeriod,
  now = Date.now(),
): UsageExportRow[] {
  const rows = db
    .prepare(
      `SELECT u.created_at, t.title, u.model, u.input_tokens, u.output_tokens
         FROM chat_message_usage u
         JOIN chat_threads t ON t.id = u.thread_id
        WHERE t.user_id = ? AND u.created_at >= ?
        ORDER BY u.created_at ASC`,
    )
    .all(userId, usagePeriodStart(period, now)) as {
    created_at: number
    title: string
    model: string
    input_tokens: number
    output_tokens: number
  }[]

  return rows.map((row) => ({
    createdAt: row.created_at,
    threadTitle: row.title,
    model: row.model,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    cost: tokenCost(row.model, row.input_tokens, row.output_tokens),
  }))
}

type UsageMessageRow = {
  role: ChatRole
  created_at: number
}

type UsageTokenRow = {
  model: string
  input_tokens: number
  output_tokens: number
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

  const periodStart = usagePeriodStart(period, now)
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

  const usageRows = db
    .prepare(
      `SELECT u.model, u.input_tokens, u.output_tokens, u.created_at
         FROM chat_message_usage u
         JOIN chat_threads t ON t.id = u.thread_id
        WHERE t.user_id = ? AND u.created_at >= ?`,
    )
    .all(userId, previousStart) as UsageTokenRow[]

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

  let tokenInput = 0
  let tokenOutput = 0
  let tokenReplies = 0
  let previousTokenInput = 0
  let previousTokenOutput = 0
  let previousCost = 0
  const models = new Map<string, UsageModelStats>()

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

  for (const row of usageRows) {
    const inputCost = tokenCost(row.model, row.input_tokens, 0)
    const outputCost = tokenCost(row.model, 0, row.output_tokens)

    if (row.created_at < periodStart) {
      previousTokenInput += row.input_tokens
      previousTokenOutput += row.output_tokens
      previousCost += inputCost + outputCost
      continue
    }

    tokenInput += row.input_tokens
    tokenOutput += row.output_tokens
    tokenReplies += 1

    const entry = models.get(row.model) ?? {
      model: row.model,
      inputTokens: 0,
      outputTokens: 0,
      replies: 0,
      costInput: 0,
      costOutput: 0,
      cost: 0,
    }
    entry.inputTokens += row.input_tokens
    entry.outputTokens += row.output_tokens
    entry.costInput += inputCost
    entry.costOutput += outputCost
    entry.cost += inputCost + outputCost
    entry.replies += 1
    models.set(row.model, entry)
  }

  const modelStats = [...models.values()]
  const cost = modelStats.reduce((sum, entry) => sum + entry.cost, 0)
  const costInput = modelStats.reduce((sum, entry) => sum + entry.costInput, 0)
  const costOutput = modelStats.reduce((sum, entry) => sum + entry.costOutput, 0)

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
    tokenInput,
    tokenOutput,
    tokenReplies,
    tokenInputDelta: percentDelta(tokenInput, previousTokenInput),
    tokenOutputDelta: percentDelta(tokenOutput, previousTokenOutput),
    costInput,
    costOutput,
    cost,
    costDelta: percentDelta(cost, previousCost),
    models: modelStats.sort((a, b) => b.cost - a.cost),
    budget: getUserBudget(userId, now),
  }
}

/** Newest conversations first, with a preview of the last message. */
export function listChatThreads(
  userId: string,
  limit = 50,
  projectId?: string,
): ChatThreadSummary[] {
  const rows = db
    .prepare(
      `SELECT t.id, t.title, t.agent_id, t.project_id,
              (SELECT a.name FROM user_agents a
                WHERE a.id = t.agent_id) AS agent_name,
              t.created_at, t.updated_at,
              (SELECT m.content FROM chat_messages m
                WHERE m.thread_id = t.id
                ORDER BY m.created_at DESC, m.rowid DESC
                LIMIT 1) AS preview,
              (SELECT COUNT(*) FROM chat_messages m
                WHERE m.thread_id = t.id) AS message_count
         FROM chat_threads t
        WHERE t.user_id = ?
          AND (? IS NULL OR t.project_id = ?)
        ORDER BY t.updated_at DESC
        LIMIT ?`,
    )
    .all(userId, projectId ?? null, projectId ?? null, limit) as ThreadRow[]

  return rows.map(toSummary)
}

function getThreadDetail(threadId: string): ChatThreadDetail | null {
  const row = db
    .prepare(
      `SELECT t.id, t.title, t.agent_id, t.project_id,
              (SELECT a.name FROM user_agents a
                WHERE a.id = t.agent_id) AS agent_name,
              t.created_at, t.updated_at,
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
      `SELECT m.id, m.role, m.content, m.charts, m.created_at,
              (SELECT f.rating FROM chat_message_feedback f
                WHERE f.message_id = m.id) AS rating,
              EXISTS(SELECT 1 FROM chat_message_feedback f
                      WHERE f.message_id = m.id
                        AND f.reported_at IS NOT NULL) AS reported
         FROM chat_messages m
        WHERE m.thread_id = ?
        ORDER BY m.created_at ASC, m.rowid ASC`,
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

type OwnedMessageRow = { id: string; thread_id: string }

/** Finds an assistant reply the user owns; `null` when it is not theirs. */
function findOwnedAssistantMessage(
  userId: string,
  messageId: string,
): OwnedMessageRow | null {
  const row = db
    .prepare(
      `SELECT m.id, m.thread_id
         FROM chat_messages m
         JOIN chat_threads t ON t.id = m.thread_id
        WHERE m.id = ? AND t.user_id = ? AND m.role = 'assistant'`,
    )
    .get(messageId, userId) as OwnedMessageRow | undefined
  return row ?? null
}

/**
 * Sets or clears the user's rating of a reply. `0` removes the thumbs vote but
 * keeps a report if the same reply was reported.
 * Returns `undefined` when the reply does not exist or is not the user's.
 */
export function rateChatMessage(
  userId: string,
  messageId: string,
  rating: ChatMessageRating,
): ChatMessageRating | null | undefined {
  const message = findOwnedAssistantMessage(userId, messageId)
  if (!message) return undefined

  const now = Date.now()

  if (rating === 0) {
    db.prepare(
      `UPDATE chat_message_feedback
          SET rating = NULL, updated_at = ?
        WHERE message_id = ?`,
    ).run(now, messageId)
    // A row with neither a vote nor a report carries no information.
    db.prepare(
      `DELETE FROM chat_message_feedback
        WHERE message_id = ? AND rating IS NULL AND reported_at IS NULL`,
    ).run(messageId)
    return null
  }

  db.prepare(
    `INSERT INTO chat_message_feedback
       (message_id, thread_id, user_id, rating, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (message_id) DO UPDATE SET
       rating = excluded.rating,
       updated_at = excluded.updated_at`,
  ).run(messageId, message.thread_id, userId, rating, now, now)

  return rating
}

/**
 * Stores a user report for a reply. Reporting the same reply again replaces the
 * previous reason and comment, so the row always reflects the latest report.
 * Returns false when the reply does not exist or is not the user's.
 */
export function reportChatMessage(
  userId: string,
  messageId: string,
  reason: ChatReportReason,
  comment: string | null,
): boolean {
  const message = findOwnedAssistantMessage(userId, messageId)
  if (!message) return false

  const now = Date.now()

  db.prepare(
    `INSERT INTO chat_message_feedback
       (message_id, thread_id, user_id, report_reason, report_comment,
        reported_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (message_id) DO UPDATE SET
       report_reason = excluded.report_reason,
       report_comment = excluded.report_comment,
       reported_at = excluded.reported_at,
       updated_at = excluded.updated_at`,
  ).run(
    messageId,
    message.thread_id,
    userId,
    reason,
    comment,
    now,
    now,
    now,
  )

  return true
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
  projectId: string | null = null,
): ChatThreadSummary {
  const id = randomUUID()
  const now = Date.now()

  const insert = db.transaction(() => {
    db.prepare(
      `INSERT INTO chat_threads
         (id, user_id, title, agent_id, project_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, userId, title, agentId, projectId, now, now)

    // A new conversation brings its project back to the top of the list.
    if (projectId) {
      db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
        now,
        projectId,
      )
    }
  })
  insert()

  return {
    id,
    title,
    agentId,
    agentName: null,
    projectId,
    preview: '',
    createdAt: now,
    updatedAt: now,
    messageCount: 0,
  }
}

/** Renames a conversation, e.g. after the agent has written its title. */
export function setChatThreadTitle(threadId: string, title: string): void {
  db.prepare('UPDATE chat_threads SET title = ? WHERE id = ?').run(
    title,
    threadId,
  )
}

/**
 * Appends a message and bumps the conversation to the top of the list.
 * `replaceReply` drops the stored answers to the last prompt first, so a
 * regenerated reply overwrites the previous one instead of being saved next to
 * it and showing up twice when the conversation is reopened.
 */
export function addChatMessage(
  threadId: string,
  role: ChatRole,
  content: string,
  charts: ChatChartPlacement[] = [],
  usage: ChatMessageUsage | null = null,
  { replaceReply = false }: { replaceReply?: boolean } = {},
): ChatThreadMessage {
  const message: ChatThreadMessage = {
    id: randomUUID(),
    role,
    content,
    charts,
    rating: null,
    reported: false,
    createdAt: Date.now(),
  }

  const insert = db.transaction(() => {
    // Usage rows cascade with the message they belong to (`foreign_keys` is on).
    if (replaceReply) {
      db.prepare(
        `DELETE FROM chat_messages
          WHERE thread_id = ? AND role = 'assistant'
            AND rowid > COALESCE((SELECT MAX(rowid) FROM chat_messages
                                   WHERE thread_id = ? AND role = 'user'), 0)`,
      ).run(threadId, threadId)
    }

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

    // Usage is written with the reply it belongs to, so billing can never
    // drift from the stored conversation.
    if (usage) {
      db.prepare(
        `INSERT INTO chat_message_usage
           (message_id, thread_id, model, input_tokens, output_tokens, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(
        message.id,
        threadId,
        usage.model,
        Math.max(0, Math.round(usage.inputTokens)),
        Math.max(0, Math.round(usage.outputTokens)),
        message.createdAt,
      )
    }

    db.prepare('UPDATE chat_threads SET updated_at = ? WHERE id = ?').run(
      message.createdAt,
      threadId,
    )
  })
  insert()

  return message
}
