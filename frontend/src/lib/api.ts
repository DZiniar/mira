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
  avgLengthDelta: number
  activeDaysDelta: number
  lastActivity: number | null
  series: UsageSeriesPoint[]
  tokenInput: number
  tokenOutput: number
  tokenReplies: number
  tokenInputDelta: number
  tokenOutputDelta: number
  models: UsageModelStats[]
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
