export type SocialProvider = 'google' | 'github'

export type DemoCredentials = {
  email: string
  password: string
}

export type PublicConfig = {
  socialProviders: SocialProvider[]
  demoAccess: boolean
  demo: DemoCredentials | null
  /** Whether the Python agent service is wired up; live replies are unavailable without it. */
  agentServiceEnabled: boolean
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

/** The monthly cap and how this calendar month stands against it. */
export type UserBudget = {
  /** Cap in USD, or null when none is set. */
  limit: number | null
  spent: number
  remaining: number | null
  /** Spend as a share of the limit, in whole percent. */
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
  avgLengthDelta: number
  activeDaysDelta: number
  lastActivity: number | null
  series: UsageSeriesPoint[]
  tokenInput: number
  tokenOutput: number
  tokenReplies: number
  tokenInputDelta: number | null
  tokenOutputDelta: number | null
  /** Spend in USD, split by input and output tokens. */
  costInput: number
  costOutput: number
  cost: number
  costDelta: number | null
  models: UsageModelStats[]
  /** Current calendar month against the cap; spend ignores the period filter. */
  budget: UserBudget
}

const apiBase = import.meta.env.VITE_API_URL ?? ''

let cached: Promise<PublicConfig> | null = null

export function getPublicConfig(): Promise<PublicConfig> {
  cached ??= fetch(`${apiBase}/api/config`)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Config request failed: ${response.status}`)
      }
      return response.json() as Promise<PublicConfig>
    })
    .catch((error: unknown) => {
      cached = null
      throw error
    })

  return cached
}

/** Personal activity behind the Usage page, for the selected period. */
export async function getMyUsage(
  period: UsagePeriod = '30d',
): Promise<UserUsageStats> {
  const response = await fetch(`${apiBase}/api/usage/me?period=${period}`, {
    credentials: 'include',
  })
  if (!response.ok) {
    throw new Error(`Usage request failed: ${response.status}`)
  }
  return response.json() as Promise<UserUsageStats>
}

/** Sets the monthly cap in USD, or clears it with null. */
export async function setMyBudget(limit: number | null): Promise<UserBudget> {
  const response = await fetch(`${apiBase}/api/usage/budget`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ limit }),
    credentials: 'include',
  })
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: unknown
    } | null
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : `Budget request failed: ${response.status}`,
    )
  }
  return response.json() as Promise<UserBudget>
}

/** One row per billed reply in the period, as a CSV download. */
export async function getUsageExport(period: UsagePeriod): Promise<Blob> {
  const response = await fetch(`${apiBase}/api/usage/me/export?period=${period}`, {
    credentials: 'include',
  })
  if (!response.ok) {
    throw new Error(`Usage export failed: ${response.status}`)
  }
  return response.blob()
}

export type MeResponse = {
  isAdmin: boolean
}

/** Session flags that must not be trusted to the client config. */
export async function getMe(): Promise<MeResponse> {
  const response = await fetch(`${apiBase}/api/me`, {
    credentials: 'include',
  })
  if (!response.ok) {
    throw new Error(`Session request failed: ${response.status}`)
  }
  return response.json() as Promise<MeResponse>
}
