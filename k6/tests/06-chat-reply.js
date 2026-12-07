import http from 'k6/http'
import { check, sleep } from 'k6'
import { Trend } from 'k6/metrics'
import {
  BASE_URL,
  bodyJson,
  completed,
  hasEvent,
  jsonHeaders,
  ndjsonEvents,
  signIn,
} from '../lib/common.js'

/**
 * 06 — Mock chat replies.
 *
 * `POST /api/chat/messages` streams NDJSON over one connection and writes the
 * user and assistant messages to SQLite. Mock mode keeps the test free and
 * deterministic while exercising the same route, stream and persistence as a
 * live model run. The mock deliberately paces its statuses, so the duration
 * budget here is seconds, not milliseconds.
 */
const streamDuration = new Trend('chat_stream_duration', true)

const prompts = [
  'Summarise the latest support tickets by priority.',
  'Which commerce category has the highest revenue?',
  'Show a chart of applications per month.',
  'What is 18% of 4,320?',
  'List the top five skills in the recruiting database.',
]

export const options = {
  scenarios: {
    mock_replies: {
      executor: 'constant-vus',
      vus: 8,
      duration: '5m',
    },
  },
  thresholds: {
    checks: ['rate>0.99'],
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<6000'],
    chat_stream_duration: ['p(95)<6000', 'p(99)<8000'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'chat-mock' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const message = prompts[Math.floor(Math.random() * prompts.length)]
  const started = Date.now()

  const res = http.post(
    `${BASE_URL}/api/chat/messages`,
    JSON.stringify({ message, agentMode: 'mock', titleMode: 'prompt' }),
    {
      headers: jsonHeaders(data.cookie),
      tags: { endpoint: 'chat/messages' },
      timeout: '30s',
    },
  )
  streamDuration.add(Date.now() - started)

  const events = ndjsonEvents(res.body)
  const threadEvent = events.find((event) => event.type === 'thread')

  check(res, {
    'reply 200': (r) => r.status === 200,
    'stream starts with thread': () => Boolean(threadEvent?.threadId),
    'stream saves the answer': () => hasEvent(events, 'saved'),
    'stream completes': () => completed(events),
    'stream reports usage': () => hasEvent(events, 'usage'),
  })

  // Reload the thread once to measure the read after the write.
  if (threadEvent?.threadId && Math.random() < 0.5) {
    const detail = http.get(
      `${BASE_URL}/api/chat/threads/${threadEvent.threadId}`,
      {
        headers: { Cookie: data.cookie },
        tags: { endpoint: 'chat/thread-detail' },
      },
    )
    check(detail, {
      'saved thread 200': (r) => r.status === 200,
      'saved thread has messages': (r) =>
        (bodyJson(r)?.messages || []).length >= 2,
    })
  }

  // Think time between turns: users read the answer before asking again.
  sleep(Math.random() * 2 + 1)
}
