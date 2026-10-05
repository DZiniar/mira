import type { ChatChart } from './chat-store'
import { config } from './config'
import { requestRemoteChatTitle, runRemoteAgent } from './agent-client'
import type {
  AgentEvent,
  AgentRunInput,
} from './agent-protocol'

export { agentStatuses } from './agent-protocol'
export type {
  AgentEvent,
  AgentRunInput,
  AgentStatus,
  AgentTurn,
} from './agent-protocol'

/**
 * The agent seam. The route only knows `runAgent`, so the fake and the real
 * runtime are interchangeable and the transport, the stream format and the
 * client stay untouched.
 *
 * `AGENT_SERVICE_URL` points at the Python LangGraph service; without it the
 * mock below keeps the demo running. Statuses are duplicated in
 * `frontend/src/lib/chat-status.ts` and events in `frontend/src/lib/chat.ts` —
 * change both sides together.
 */
export const agentServiceEnabled = Boolean(config.agentServiceUrl)

/** Shown at the end of every mocked answer so the demo never pretends to reason. */
const MOCK_NOTICE =
  'This reply is produced by the mock agent on the API. The model is not connected yet, so the reasoning is canned.'

/** Splits a reply into word-sized deltas, keeping the whitespace in front. */
function toChunks(text: string): string[] {
  return text.match(/\s*\S+/g) ?? []
}

/**
 * Placeholder token estimate until a real model reports usage: roughly four
 * characters per token, which is close enough to show the token spend.
 */
function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4))
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Keeps a quoted prompt readable inside the answer. */
function shorten(text: string, limit = 120): string {
  if (text.length <= limit) return text
  return `${text.slice(0, limit - 3).trimEnd()}...`
}

/**
 * A reply as the client sees it: the text before the charts, the charts
 * themselves, and the text after them. Splitting text around the charts lets
 * the notice stay at the end of the answer while the charts sit in the middle.
 */
type MockAnswer = {
  intro: string
  charts: ChatChart[]
  outro: string
}

/** Chart data behind the demo replies, shaped like the Analytics page. */
type ChartDataset = {
  days: number
  bucket: 'day' | 'week'
  kpis: {
    conversations: number
    messages: number
    avgLength: number
    responseTime: number
    conversationsDelta: number
    messagesDelta: number
    avgLengthDelta: number
    responseTimeDelta: number
  }
  series: { label: string; conversations: number; messages: number }[]
  topics: { label: string; value: number }[]
}

const chartDatasets: Record<'7d' | '30d' | '90d', ChartDataset> = {
  '7d': {
    days: 7,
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
  },
  '30d': {
    days: 30,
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
  },
  '90d': {
    days: 90,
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
  },
}

const numberFormat = new Intl.NumberFormat('en-US')

/** Prompts that ask for numbers get the chart-shaped reply. */
const chartIntentPattern =
  /\b(charts?|graphs?|plots?|analytics|statistics|stats|metrics|usage|trends?|dashboards?|reports?)\b|график|статистик|аналитик|метрик/i

function chartDatasetFor(topic: string): ChartDataset {
  if (/\b(week|7 days?|seven days?)\b|недел/i.test(topic)) {
    return chartDatasets['7d']
  }
  if (/\b(quarter|90 days?|three months?)\b|квартал/i.test(topic)) {
    return chartDatasets['90d']
  }
  return chartDatasets['30d']
}

/** Builds the same dashboard the Analytics page shows, from a fixed dataset. */
function chartAnswer(topic: string): MockAnswer {
  const data = chartDatasetFor(topic)
  const bucket = data.bucket
  const peak = data.series.reduce((best, point) =>
    point.conversations > best.conversations ? point : best,
  )
  const totalTopics = data.topics.reduce((sum, item) => sum + item.value, 0)
  const topTopic = data.topics.reduce((best, item) =>
    item.value > best.value ? item : best,
  )
  const labels = data.series.map((point) => point.label)

  const charts: ChatChart[] = [
    {
      kind: 'kpi',
      title: 'Workspace activity',
      items: [
        {
          label: 'Conversations',
          value: numberFormat.format(data.kpis.conversations),
          delta: data.kpis.conversationsDelta,
          deltaUnit: '%',
        },
        {
          label: 'Messages',
          value: numberFormat.format(data.kpis.messages),
          delta: data.kpis.messagesDelta,
          deltaUnit: '%',
        },
        {
          label: 'Messages per conversation',
          value: data.kpis.avgLength.toFixed(1),
          delta: data.kpis.avgLengthDelta,
        },
        {
          label: 'Avg. response time',
          value: `${data.kpis.responseTime.toFixed(1)}s`,
          delta: data.kpis.responseTimeDelta,
          deltaUnit: 's',
          positiveIsGood: false,
        },
      ],
    },
    {
      kind: 'bar',
      title: `Conversations per ${bucket}`,
      labels,
      series: [
        {
          label: 'Conversations',
          values: data.series.map((point) => point.conversations),
        },
      ],
    },
    {
      kind: 'pie',
      title: 'Conversations by topic',
      slices: data.topics,
    },
  ]

  const intro = `${[
    `Here is the workspace activity for the last ${data.days} days, as charts.`,
    `Conversations peak at ${peak.label} with ${numberFormat.format(peak.conversations)}, and ${topTopic.label.toLowerCase()} is the largest topic at ${Math.round((topTopic.value / totalTopics) * 100)}%.`,
  ].join('\n\n')}\n\n`

  return { intro, charts, outro: MOCK_NOTICE }
}

/** Labels for the mock reply, so a custom agent names what it would use. */
const mockToolLabels: Record<string, string> = {
  web_search: 'web search',
  fetch_page: 'page fetch',
  calculate: 'calculator',
  charts: 'charts',
  sql: 'SQL query',
  documents: 'project documents',
}

function customMockAnswer(input: AgentRunInput): MockAnswer | null {
  const config = input.agentConfig
  if (!config) return null
  const tools = config.tools
    .map((toolId) => mockToolLabels[toolId] ?? toolId)
    .join(', ')
  return {
    intro: [
      `**${config.name}** is a custom agent. You asked: "${shorten(input.message, 160)}"`,
      `Its tool set: ${tools}. In a live run it would plan the task, call those tools when they help, and answer from their results.`,
    ].join('\n\n'),
    charts: [],
    outro: MOCK_NOTICE,
  }
}

/**
 * Canned answers that react to the prompt just enough to exercise the chat:
 * greetings, capability questions, chart requests and a generic structured
 * answer. The real agent replaces this function with a model call.
 */
function mockAnswer(input: AgentRunInput): MockAnswer {
  const custom = customMockAnswer(input)
  if (custom) return custom

  const topic = oneLine(input.message)
  const earlier = input.history.filter((turn) => turn.role === 'user').length
  const contextLine =
    earlier > 0
      ? `The thread history reaches the agent: ${earlier} earlier ${
          earlier === 1 ? 'message' : 'messages'
        } in this conversation.`
      : 'This is the first message in the conversation.'

  const plain = (text: string): MockAnswer => ({
    intro: text,
    charts: [],
    outro: '',
  })

  if (/^(hi|hey|hello|yo|good (morning|afternoon|evening))\b/i.test(topic)) {
    return plain(
      [
        `Hi, Mira here. ${contextLine}`,
        'Tell me what you are working on and I will take it from there.',
        MOCK_NOTICE,
      ].join('\n\n'),
    )
  }

  if (/^(help|what can you do)\b/i.test(topic) || /\bcapabilities\b/i.test(topic)) {
    return plain(
      [
        'Here is what the agent is set up to do once a model is connected:',
        [
          '1. Plan the task before writing.',
          '2. Report its state while it works.',
          '3. Stream the answer word by word and save it to the conversation.',
          '4. Draw the numbers it finds as charts, the same way the Analytics page does.',
        ].join('\n'),
        MOCK_NOTICE,
      ].join('\n\n'),
    )
  }

  if (chartIntentPattern.test(topic)) {
    return chartAnswer(topic)
  }

  return plain(
    [
      `Here is a mock answer to "${shorten(topic)}".`,
      [
        'What I would do',
        '1. Restate the request as a concrete result.',
        '2. Pull in the context that is already in this conversation.',
        '3. Draft the shortest answer that reaches that result.',
      ].join('\n'),
      contextLine,
      MOCK_NOTICE,
    ].join('\n\n'),
  )
}

/**
 * Scripted stand-in for a real agent run. It reports the usual statuses, then
 * streams the canned answer and a token estimate. Pacing is the route's job,
 * so this generator stays synchronous in spirit and easy to unit test.
 */
async function* runMockAgent(input: AgentRunInput): AsyncGenerator<AgentEvent> {
  yield { type: 'status', status: 'planning' }
  yield { type: 'status', status: 'thinking' }
  yield { type: 'status', status: 'tool_calling' }
  yield { type: 'status', status: 'waiting' }
  yield { type: 'status', status: 'executing' }

  const answer = mockAnswer(input)
  for (const delta of toChunks(answer.intro)) {
    yield { type: 'text', delta }
  }
  for (const chart of answer.charts) {
    yield { type: 'chart', chart }
  }
  for (const delta of toChunks(answer.outro)) {
    yield { type: 'text', delta }
  }

  yield {
    type: 'usage',
    // No model ran, so the estimate is billed under its own name instead of
    // pretending to be a real model's spend.
    model: 'mock',
    inputTokens: estimateTokens(input.message),
    outputTokens: estimateTokens(
      `${answer.intro}\n${answer.outro}\n${JSON.stringify(answer.charts)}`,
    ),
  }
}

/**
 * Runs the agent for one prompt. With `AGENT_SERVICE_URL` set the events come
 * from the Python service; otherwise the mock below produces them.
 */
export function runAgent(input: AgentRunInput): AsyncGenerator<AgentEvent> {
  const mock = input.agentMode === 'mock' || !agentServiceEnabled
  return mock ? runMockAgent(input) : runRemoteAgent(input)
}

/**
 * Title of a new conversation written by the live model. Never throws: a
 * failed title call falls back to the title from the first message, so naming
 * a chat cannot break the reply.
 */
export async function generateChatTitle(
  message: string,
  agentId: string | null = null,
  reply?: string,
): Promise<string | null> {
  if (!agentServiceEnabled) return null
  try {
    return await requestRemoteChatTitle(message, agentId, reply)
  } catch (error) {
    console.error('Agent title generation failed:', error)
    return null
  }
}
