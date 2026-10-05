import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import {
  getUserUsageStats,
  listUsageExport,
  setUserBudget,
  type UsagePeriod,
} from '../chat-store'
import type { AppEnv } from '../middleware/session'

const periodSchema = z.enum(['7d', '30d', '90d'] satisfies UsagePeriod[])

/** One CSV cell, quoted only when the value could break the row. */
function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const usageRoutes = new Hono<AppEnv>()

/** Signed-in user's own activity: totals plus the series behind the charts. */
usageRoutes.get('/me', (c) => {
  const session = c.get('session')
  if (!session) return c.json({ error: 'Not signed in.' }, 401)

  const parsed = periodSchema.safeParse(c.req.query('period'))
  const period: UsagePeriod = parsed.success ? parsed.data : '30d'

  return c.json(getUserUsageStats(session.user.id, period))
})

/** Billed replies in the period as a downloadable CSV. */
usageRoutes.get('/me/export', (c) => {
  const session = c.get('session')
  if (!session) return c.json({ error: 'Not signed in.' }, 401)

  const parsed = periodSchema.safeParse(c.req.query('period'))
  const period: UsagePeriod = parsed.success ? parsed.data : '30d'
  const rows = listUsageExport(session.user.id, period)

  const lines = [
    ['Date', 'Conversation', 'Model', 'Input tokens', 'Output tokens', 'Cost (USD)'],
    ...rows.map((row) => [
      new Date(row.createdAt).toISOString(),
      row.threadTitle,
      row.model,
      row.inputTokens,
      row.outputTokens,
      row.cost.toFixed(6),
    ]),
  ]

  c.header('Content-Type', 'text/csv; charset=utf-8')
  c.header(
    'Content-Disposition',
    `attachment; filename="mira-usage-${period}.csv"`,
  )
  c.header('Cache-Control', 'no-store')
  return c.body(lines.map((cells) => cells.map(csvCell).join(',')).join('\n') + '\n')
})

/** Sets or clears the monthly spending cap; null removes it. */
usageRoutes.put(
  '/budget',
  zValidator(
    'json',
    z.object({
      limit: z.number().min(0.01).max(100_000).nullable(),
    }),
  ),
  (c) => {
    const session = c.get('session')
    if (!session) return c.json({ error: 'Not signed in.' }, 401)

    const { limit } = c.req.valid('json')
    return c.json(setUserBudget(session.user.id, limit))
  },
)
