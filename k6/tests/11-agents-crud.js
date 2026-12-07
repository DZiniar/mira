import http from 'k6/http'
import { check, sleep } from 'k6'
import {
  BASE_URL,
  bodyJson,
  jsonHeaders,
  signIn,
  unique,
} from '../lib/common.js'

/**
 * 11 — User-built agents CRUD.
 *
 * The marketplace writes to `user_agents`: create, patch, read back, then
 * archive. A user may hold 12 active agents, so every iteration archives what
 * it creates; otherwise the scenario would start returning 409 after the first
 * few minutes and measure the conflict path instead of the write path.
 */
export const options = {
  scenarios: {
    agents: {
      executor: 'constant-vus',
      vus: 10,
      duration: '4m',
    },
  },
  thresholds: {
    checks: ['rate>0.995'],
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<300', 'p(99)<700'],
    'http_req_duration{endpoint:agents/create}': ['p(95)<300'],
    'http_req_duration{endpoint:agents/update}': ['p(95)<250'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'agents' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const name = unique('k6 agent')

  const created = http.post(
    `${BASE_URL}/api/agents`,
    JSON.stringify({
      name,
      description: 'Agent created by the k6 agents scenario',
      icon: 'science',
      systemPrompt:
        'You are a load-test agent. Answer briefly and cite the tools you use.',
      tools: ['calculate', 'charts'],
      starters: ['Summarise the last run'],
    }),
    {
      headers: jsonHeaders(data.cookie),
      tags: { endpoint: 'agents/create' },
    },
  )

  const id = bodyJson(created)?.id
  check(created, {
    'agent created': (r) => r.status === 201,
    'agent has an id': () => Boolean(id),
  })

  if (!id) {
    sleep(1)
    return
  }

  const updated = http.patch(
    `${BASE_URL}/api/agents/${id}`,
    JSON.stringify({ description: 'Updated by the k6 agents scenario' }),
    {
      headers: jsonHeaders(data.cookie),
      tags: { endpoint: 'agents/update' },
    },
  )
  check(updated, {
    'agent updated': (r) => r.status === 200,
    'agent description changed': (r) =>
      String(bodyJson(r)?.description || '').startsWith('Updated'),
  })

  const read = http.get(`${BASE_URL}/api/agents/${id}`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'agents/detail' },
  })
  check(read, { 'agent read 200': (r) => r.status === 200 })

  const list = http.get(`${BASE_URL}/api/agents`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'agents/list' },
  })
  check(list, {
    'agent list 200': (r) => r.status === 200,
    'agent list contains created id': (r) =>
      (bodyJson(r)?.agents || []).some((agent) => agent.id === id),
  })

  const archived = http.del(`${BASE_URL}/api/agents/${id}`, null, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'agents/archive' },
  })
  check(archived, { 'agent archived': (r) => r.status === 200 })

  sleep(Math.random() * 1.5 + 0.5)
}
