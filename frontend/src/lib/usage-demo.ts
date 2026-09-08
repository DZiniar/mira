/**
 * Placeholder usage data for the analytics page. The backend does not store
 * conversation history yet, so the page ships with a fixed demo dataset that
 * has the same shape the future `/api/usage` response should have.
 */

export type UsagePeriod = '7d' | '30d' | '90d'

export type UsageBucket = 'day' | 'week' | 'month'

export type UsagePoint = {
  label: string
  conversations: number
  messages: number
}

export type UsageKpi = {
  conversations: number
  messages: number
  avgLength: number
  responseTime: number
  conversationsDelta: number
  messagesDelta: number
  avgLengthDelta: number
  responseTimeDelta: number
}

export type UsageDataset = {
  period: UsagePeriod
  /** Bucket size used by the time-series charts. */
  bucket: UsageBucket
  kpis: UsageKpi
  series: UsagePoint[]
  topics: { label: string; value: number }[]
  intents: { label: string; share: number }[]
}

export const usageDatasets: Record<UsagePeriod, UsageDataset> = {
  '7d': {
    period: '7d',
    bucket: 'day',
    kpis: {
      conversations: 82,
      messages: 573,
      avgLength: 7.0,
      responseTime: 1.6,
      conversationsDelta: 9,
      messagesDelta: 11,
      avgLengthDelta: 0.2,
      responseTimeDelta: -0.2,
    },
    series: [
      { label: 'Nov 11', conversations: 11, messages: 78 },
      { label: 'Nov 12', conversations: 14, messages: 96 },
      { label: 'Nov 13', conversations: 12, messages: 84 },
      { label: 'Nov 14', conversations: 16, messages: 118 },
      { label: 'Nov 15', conversations: 9, messages: 59 },
      { label: 'Nov 16', conversations: 7, messages: 46 },
      { label: 'Nov 17', conversations: 13, messages: 92 },
    ],
    topics: [
      { label: 'Planning', value: 28 },
      { label: 'Research', value: 20 },
      { label: 'Writing', value: 15 },
      { label: 'Code', value: 12 },
      { label: 'Other', value: 7 },
    ],
    intents: [
      { label: 'Summarize a document', share: 26 },
      { label: 'Plan a trip', share: 21 },
      { label: 'Draft an email', share: 18 },
      { label: 'Debug a snippet', share: 14 },
      { label: 'Compare options', share: 11 },
    ],
  },
  '30d': {
    period: '30d',
    bucket: 'week',
    kpis: {
      conversations: 346,
      messages: 2476,
      avgLength: 7.2,
      responseTime: 1.7,
      conversationsDelta: 12,
      messagesDelta: 14,
      avgLengthDelta: 0.3,
      responseTimeDelta: -0.3,
    },
    series: [
      { label: 'Oct 20', conversations: 61, messages: 438 },
      { label: 'Oct 27', conversations: 66, messages: 469 },
      { label: 'Nov 3', conversations: 72, messages: 516 },
      { label: 'Nov 10', conversations: 69, messages: 492 },
      { label: 'Nov 17', conversations: 78, messages: 561 },
    ],
    topics: [
      { label: 'Planning', value: 118 },
      { label: 'Research', value: 83 },
      { label: 'Writing', value: 62 },
      { label: 'Code', value: 52 },
      { label: 'Other', value: 31 },
    ],
    intents: [
      { label: 'Summarize a document', share: 24 },
      { label: 'Plan a trip', share: 19 },
      { label: 'Draft an email', share: 17 },
      { label: 'Debug a snippet', share: 15 },
      { label: 'Compare options', share: 12 },
    ],
  },
  '90d': {
    period: '90d',
    bucket: 'week',
    kpis: {
      conversations: 665,
      messages: 4763,
      avgLength: 7.2,
      responseTime: 1.6,
      conversationsDelta: 16,
      messagesDelta: 21,
      avgLengthDelta: 0.4,
      responseTimeDelta: -0.4,
    },
    series: [
      { label: 'Sep 1', conversations: 34, messages: 241 },
      { label: 'Sep 8', conversations: 41, messages: 302 },
      { label: 'Sep 15', conversations: 38, messages: 268 },
      { label: 'Sep 22', conversations: 47, messages: 338 },
      { label: 'Sep 29', conversations: 52, messages: 371 },
      { label: 'Oct 6', conversations: 49, messages: 352 },
      { label: 'Oct 13', conversations: 61, messages: 438 },
      { label: 'Oct 20', conversations: 58, messages: 415 },
      { label: 'Oct 27', conversations: 66, messages: 469 },
      { label: 'Nov 3', conversations: 72, messages: 516 },
      { label: 'Nov 10', conversations: 69, messages: 492 },
      { label: 'Nov 17', conversations: 78, messages: 561 },
    ],
    topics: [
      { label: 'Planning', value: 226 },
      { label: 'Research', value: 160 },
      { label: 'Writing', value: 120 },
      { label: 'Code', value: 100 },
      { label: 'Other', value: 59 },
    ],
    intents: [
      { label: 'Summarize a document', share: 23 },
      { label: 'Plan a trip', share: 20 },
      { label: 'Draft an email', share: 16 },
      { label: 'Debug a snippet', share: 14 },
      { label: 'Compare options', share: 11 },
    ],
  },
}

export const usagePeriods: { value: UsagePeriod; label: string }[] = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
]

/** Brand-aligned series colours shared by the charts and their legends. */
export const usageChartColors = [
  '#1E5B45',
  '#A8502D',
  '#6C8A78',
  '#C9855F',
  '#8A7A62',
] as const
