import {
  getMyUsage,
  type UsagePeriod,
  type UserBudget,
  type UserUsageStats,
} from './api'

/**
 * Usage stats fetched for a period, kept at module level so the workspace can
 * warm the cache before the Usage page opens.
 */
const cache = new Map<UsagePeriod, UserUsageStats>()
const pending = new Map<UsagePeriod, Promise<UserUsageStats>>()

/** Stats already fetched for a period, if any. */
export function getCachedUsage(period: UsagePeriod): UserUsageStats | null {
  return cache.get(period) ?? null
}

/**
 * Fetches stats for a period and caches the result. Concurrent callers share
 * one request, so a prefetch and the page mount never double-fetch.
 */
export function loadUsage(period: UsagePeriod): Promise<UserUsageStats> {
  const existing = pending.get(period)
  if (existing) return existing

  const request = getMyUsage(period)
    .then((stats) => {
      cache.set(period, stats)
      return stats
    })
    .finally(() => {
      pending.delete(period)
    })

  pending.set(period, request)
  return request
}

/** Best-effort warm-up: failures stay quiet and surface on the page itself. */
export function prefetchUsage(period: UsagePeriod): void {
  loadUsage(period).catch(() => undefined)
}

/**
 * Drops cached periods after a reply reports token usage. The next visit to
 * the Usage page then shows the server-side billing totals of that reply.
 */
export function invalidateUsage(): void {
  cache.clear()
  pending.clear()
}

/**
 * Replaces the budget in every cached period after the cap is saved, so a
 * period switch does not bring back the previous limit.
 */
export function updateCachedBudget(budget: UserBudget): void {
  for (const [period, stats] of cache) {
    cache.set(period, { ...stats, budget })
  }
}
