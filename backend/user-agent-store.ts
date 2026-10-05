import { randomUUID } from 'node:crypto'
import { db } from './db'

/**
 * User-built marketplace agents. Built-in agents stay in code; these live in
 * SQLite per owner, and the run config travels to the Python service with each
 * message instead of being read from the auth database there.
 */

export const agentToolIds = [
  'web_search',
  'fetch_page',
  'calculate',
  'charts',
  'sql',
  'documents',
] as const

export type AgentToolId = (typeof agentToolIds)[number]

export const agentIconIds = [
  'smart_toy',
  'insights',
  'description',
  'storage',
  'science',
  'code',
  'translate',
  'travel_explore',
  'calculate',
  'support_agent',
  'school',
  'campaign',
] as const

export type AgentIconId = (typeof agentIconIds)[number]

export type UserAgent = {
  id: string
  name: string
  description: string
  icon: AgentIconId
  systemPrompt: string
  tools: AgentToolId[]
  starters: string[]
  createdAt: number
  updatedAt: number
  archived: boolean
}

/** Input shape shared by create and patch; every value is already validated. */
export type UserAgentInput = {
  name: string
  description: string
  icon: AgentIconId
  systemPrompt: string
  tools: AgentToolId[]
  starters: string[]
}

/** Limits live here and are imported by the route, so both cannot drift. */
export const userAgentLimits = {
  maxActive: 12,
  nameMin: 2,
  nameMax: 40,
  descriptionMax: 200,
  promptMin: 20,
  promptMax: 8000,
  toolsMin: 1,
  toolsMax: 6,
  startersMax: 4,
  starterMin: 3,
  starterMax: 120,
} as const

export function initUserAgentsSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_agents (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT 'smart_toy',
      system_prompt TEXT NOT NULL,
      tools TEXT NOT NULL DEFAULT '[]',
      starters TEXT NOT NULL DEFAULT '[]',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      archived_at INTEGER
    );

    CREATE INDEX IF NOT EXISTS user_agents_user_updated
      ON user_agents (user_id, updated_at DESC);

    CREATE INDEX IF NOT EXISTS user_agents_user_active
      ON user_agents (user_id, archived_at);
  `)
}

type AgentRow = {
  id: string
  name: string
  description: string
  icon: string
  system_prompt: string
  tools: string
  starters: string
  created_at: number
  updated_at: number
  archived_at: number | null
}

function isToolId(value: unknown): value is AgentToolId {
  return (
    typeof value === 'string' &&
    (agentToolIds as readonly string[]).includes(value)
  )
}

function isIconId(value: unknown): value is AgentIconId {
  return (
    typeof value === 'string' &&
    (agentIconIds as readonly string[]).includes(value)
  )
}

/** Stored JSON columns are parsed defensively: a broken row reads as empty. */
function parseToolIds(raw: string): AgentToolId[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isToolId)
  } catch {
    return []
  }
}

function parseStarters(raw: string): string[] {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string')
  } catch {
    return []
  }
}

function toUserAgent(row: AgentRow): UserAgent {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    icon: isIconId(row.icon) ? row.icon : 'smart_toy',
    systemPrompt: row.system_prompt,
    tools: parseToolIds(row.tools),
    starters: parseStarters(row.starters),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archived: row.archived_at !== null,
  }
}

export type UserAgentWriteResult =
  | { ok: true; agent: UserAgent }
  | { ok: false; reason: 'limit' | 'duplicate' }

/** Case-insensitive name clash among the owner's active agents. */
function nameTaken(
  userId: string,
  name: string,
  exceptId: string | null,
): boolean {
  const row = db
    .prepare(
      `SELECT id FROM user_agents
        WHERE user_id = ? AND archived_at IS NULL
          AND lower(name) = lower(?)
          AND (? IS NULL OR id <> ?)
        LIMIT 1`,
    )
    .get(userId, name, exceptId, exceptId)
  return Boolean(row)
}

function activeCount(userId: string): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM user_agents
        WHERE user_id = ? AND archived_at IS NULL`,
    )
    .get(userId) as { count: number }
  return row.count
}

export function listUserAgents(userId: string): UserAgent[] {
  const rows = db
    .prepare(
      `SELECT * FROM user_agents
        WHERE user_id = ? AND archived_at IS NULL
        ORDER BY updated_at DESC, rowid DESC`,
    )
    .all(userId) as AgentRow[]
  return rows.map(toUserAgent)
}

/** One agent of the owner, archived included, or `null`. */
export function getUserAgent(userId: string, id: string): UserAgent | null {
  const row = db
    .prepare('SELECT * FROM user_agents WHERE id = ? AND user_id = ?')
    .get(id, userId) as AgentRow | undefined
  return row ? toUserAgent(row) : null
}

/**
 * Config for a run started from a saved id. Archived agents keep answering
 * existing conversations, so only list/create ignore them.
 */
export function getUserAgentForRun(
  userId: string,
  id: string,
): UserAgent | null {
  return getUserAgent(userId, id)
}

/** Active agent of the owner that a new conversation may use. */
export function getActiveUserAgent(
  userId: string,
  id: string,
): UserAgent | null {
  const agent = getUserAgent(userId, id)
  return agent && !agent.archived ? agent : null
}

export function createUserAgent(
  userId: string,
  input: UserAgentInput,
): UserAgentWriteResult {
  if (activeCount(userId) >= userAgentLimits.maxActive) {
    return { ok: false, reason: 'limit' }
  }
  if (nameTaken(userId, input.name, null)) {
    return { ok: false, reason: 'duplicate' }
  }

  const id = `ua_${randomUUID()}`
  const now = Date.now()
  db.prepare(
    `INSERT INTO user_agents
       (id, user_id, name, description, icon, system_prompt, tools, starters,
        created_at, updated_at, archived_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
  ).run(
    id,
    userId,
    input.name,
    input.description,
    input.icon,
    input.systemPrompt,
    JSON.stringify(input.tools),
    JSON.stringify(input.starters),
    now,
    now,
  )

  const agent = getUserAgent(userId, id)
  // The insert just succeeded, so a missing row would be a broken connection.
  if (!agent) throw new Error('Created agent could not be read back.')
  return { ok: true, agent }
}

/** Applies a validated partial update; unknown or foreign ids return `null`. */
export function updateUserAgent(
  userId: string,
  id: string,
  patch: Partial<UserAgentInput>,
): UserAgentWriteResult | null {
  const existing = getUserAgent(userId, id)
  if (!existing) return null

  if (
    patch.name !== undefined &&
    nameTaken(userId, patch.name, id)
  ) {
    return { ok: false, reason: 'duplicate' }
  }

  const next = {
    name: patch.name ?? existing.name,
    description: patch.description ?? existing.description,
    icon: patch.icon ?? existing.icon,
    systemPrompt: patch.systemPrompt ?? existing.systemPrompt,
    tools: patch.tools ?? existing.tools,
    starters: patch.starters ?? existing.starters,
  }

  db.prepare(
    `UPDATE user_agents
        SET name = ?, description = ?, icon = ?, system_prompt = ?,
            tools = ?, starters = ?, updated_at = ?
      WHERE id = ? AND user_id = ?`,
  ).run(
    next.name,
    next.description,
    next.icon,
    next.systemPrompt,
    JSON.stringify(next.tools),
    JSON.stringify(next.starters),
    Date.now(),
    id,
    userId,
  )

  const agent = getUserAgent(userId, id)
  if (!agent) throw new Error('Updated agent could not be read back.')
  return { ok: true, agent }
}

/** Soft delete: the card leaves the marketplace, old conversations keep working. */
export function archiveUserAgent(userId: string, id: string): boolean {
  const result = db
    .prepare(
      `UPDATE user_agents
          SET archived_at = ?, updated_at = ?
        WHERE id = ? AND user_id = ? AND archived_at IS NULL`,
    )
    .run(Date.now(), Date.now(), id, userId)
  return result.changes > 0
}
