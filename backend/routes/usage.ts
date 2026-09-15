import { Hono } from 'hono'
import { z } from 'zod'
import { getUserUsageStats, type UsagePeriod } from '../chat-store'
import type { AppEnv } from '../middleware/session'

const periodSchema = z.enum(['7d', '30d', '90d'] satisfies UsagePeriod[])

export const usageRoutes = new Hono<AppEnv>()

/** Signed-in user's own activity: totals plus the series behind the charts. */
usageRoutes.get('/me', (c) => {
  const session = c.get('session')
  if (!session) return c.json({ error: 'Not signed in.' }, 401)

  const parsed = periodSchema.safeParse(c.req.query('period'))
  const period: UsagePeriod = parsed.success ? parsed.data : '30d'

  return c.json(getUserUsageStats(session.user.id, period))
})
