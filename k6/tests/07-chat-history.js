import http from 'k6/http'
import { check, sleep } from 'k6'
import {
  BASE_URL,
  bodyJson,
  jsonHeaders,
  signIn,
} from '../lib/common.js'

/**
 * 07 — Conversation history reads.
 *
 * Opening an old conversation reads the thread, its messages, charts and usage,
 * then one of three actions: export Markdown, create a share link, or rate the
 * last reply. These routes are read-heavy but each one touches a different
 * table.
 */
export const options = {
  scenarios: {
    history: {
      executor: 'constant-vus',
      vus: 40,
      duration: '3m',
    },
  },
  thresholds: {
    checks: ['rate>0.998'],
    http_req_failed: ['rate<0.005'],
    http_req_duration: ['p(95)<150', 'p(99)<400'],
    'http_req_duration{endpoint:chat/thread-detail}': ['p(95)<120'],
    'http_req_duration{endpoint:chat/export}': ['p(95)<180'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'history' },
}

export function setup() {
  const cookie = signIn()
  const created = http.post(
    `${BASE_URL}/api/chat/messages`,
    JSON.stringify({
      message: 'Give me a short summary of the demo databases.',
      agentMode: 'mock',
      titleMode: 'prompt',
    }),
    { headers: jsonHeaders(cookie), tags: { endpoint: 'chat/messages' } },
  )
  const events = String(created.body || '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch (_error) {
        return null
      }
    })
  const thread = events.find((event) => event?.type === 'thread')
  const saved = events.find((event) => event?.type === 'saved')

  return {
    cookie,
    threadId: thread?.threadId || null,
    messageId: saved?.messageId || null,
  }
}

export default function (data) {
  if (!data.threadId) return

  const detail = http.get(`${BASE_URL}/api/chat/threads/${data.threadId}`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'chat/thread-detail' },
  })
  check(detail, {
    'detail 200': (r) => r.status === 200,
    'detail has messages': (r) => (bodyJson(r)?.messages || []).length > 0,
  })

  const action = Math.random()
  if (action < 0.45) {
    const exported = http.get(
      `${BASE_URL}/api/chat/threads/${data.threadId}/export`,
      {
        headers: { Cookie: data.cookie },
        tags: { endpoint: 'chat/export' },
      },
    )
    check(exported, {
      'export 200': (r) => r.status === 200,
      'export is markdown': (r) =>
        String(r.headers['Content-Type'] || '').includes('text/markdown'),
      'export has a title': (r) => String(r.body || '').startsWith('# '),
    })
  } else if (action < 0.75) {
    const shared = http.post(
      `${BASE_URL}/api/chat/threads/${data.threadId}/share`,
      '{}',
      {
        headers: jsonHeaders(data.cookie),
        tags: { endpoint: 'chat/share' },
      },
    )
    check(shared, {
      'share 200': (r) => r.status === 200,
      'share returns a token': (r) => Boolean(bodyJson(r)?.token),
    })

    const token = bodyJson(shared)?.token
    if (token) {
      const publicRead = http.get(`${BASE_URL}/api/shared/${token}`, {
        tags: { endpoint: 'shared/conversation' },
      })
      check(publicRead, { 'shared read 200': (r) => r.status === 200 })
    }
  } else if (data.messageId) {
    const rated = http.put(
      `${BASE_URL}/api/chat/messages/${data.messageId}/rating`,
      JSON.stringify({ rating: Math.random() < 0.8 ? 1 : -1 }),
      {
        headers: jsonHeaders(data.cookie),
        tags: { endpoint: 'chat/rating' },
      },
    )
    check(rated, { 'rating 200': (r) => r.status === 200 })
  }

  sleep(Math.random() * 0.8 + 0.2)
}
