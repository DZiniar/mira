import http from 'k6/http'
import { check, sleep } from 'k6'
import { BASE_URL, bodyJson, signIn } from '../lib/common.js'

/**
 * 05 — Conversation list.
 *
 * The dashboard sidebar calls `GET /api/chat/threads` on every load and after
 * every completed reply. The query joins messages and usage per thread, so this
 * is the first place where SQLite read cost shows up.
 */
export const options = {
  scenarios: {
    thread_list: {
      executor: 'constant-vus',
      vus: 40,
      duration: '4m',
    },
  },
  thresholds: {
    checks: ['rate>0.999'],
    http_req_failed: ['rate<0.005'],
    http_req_duration: ['p(95)<120', 'p(99)<300'],
    'http_req_duration{endpoint:chat/threads}': ['p(95)<120'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'threads' },
}

export function setup() {
  const cookie = signIn()
  const res = http.get(`${BASE_URL}/api/chat/threads`, {
    headers: { Cookie: cookie },
    tags: { endpoint: 'chat/threads' },
  })
  const body = bodyJson(res)
  const threadIds = (body?.threads || []).map((thread) => thread.id)
  return { cookie, threadIds }
}

export default function (data) {
  const list = http.get(`${BASE_URL}/api/chat/threads`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'chat/threads' },
  })
  check(list, {
    'threads 200': (r) => r.status === 200,
    'threads is an array': (r) => Array.isArray(bodyJson(r)?.threads),
  })

  // Follow one conversation like the sidebar does when the user clicks it.
  if (data.threadIds.length > 0 && Math.random() < 0.6) {
    const id = data.threadIds[Math.floor(Math.random() * data.threadIds.length)]
    const detail = http.get(`${BASE_URL}/api/chat/threads/${id}`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'chat/thread-detail' },
    })
    check(detail, {
      'thread detail 200': (r) => r.status === 200,
      'thread detail has messages': (r) =>
        Array.isArray(bodyJson(r)?.messages),
    })
  }

  sleep(Math.random() * 0.6 + 0.2)
}
