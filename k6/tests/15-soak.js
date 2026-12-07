import http from 'k6/http'
import { check, sleep } from 'k6'
import { Gauge } from 'k6/metrics'
import { BASE_URL, jsonHeaders, signIn } from '../lib/common.js'

/**
 * 15 — Soak.
 *
 * Four hours at a constant 30 VUs, dominated by reads with a small write share.
 * The run is meant to catch what a short test cannot: file descriptor leaks,
 * SQLite WAL growth, a slow session-cache miss rate, and p95 drift over time.
 *
 * Start it with:  k6 run --out json=results/soak-raw.json k6/tests/15-soak.js
 * A Grafana/Prometheus sink is optional; the summary still records the totals.
 */
const iterationGauge = new Gauge('soak_iteration')

export const options = {
  scenarios: {
    soak: {
      executor: 'constant-vus',
      vus: 30,
      duration: '4h',
      gracefulStop: '2m',
    },
  },
  thresholds: {
    checks: ['rate>0.999'],
    http_req_failed: ['rate<0.002'],
    http_req_duration: ['p(95)<150', 'p(99)<400'],
    'http_req_duration{endpoint:me}': ['p(95)<100'],
    'http_req_duration{endpoint:chat/threads}': ['p(95)<140'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'soak' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  iterationGauge.add(__ITER)

  const roll = Math.random()

  if (roll < 0.35) {
    const res = http.get(`${BASE_URL}/api/me`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'me' },
    })
    check(res, { 'me 200': (r) => r.status === 200 })
  } else if (roll < 0.6) {
    const res = http.get(`${BASE_URL}/api/chat/threads`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'chat/threads' },
    })
    check(res, { 'threads 200': (r) => r.status === 200 })
  } else if (roll < 0.75) {
    const res = http.get(`${BASE_URL}/api/usage/me?period=30d`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'usage/me' },
    })
    check(res, { 'usage 200': (r) => r.status === 200 })
  } else if (roll < 0.88) {
    const res = http.get(`${BASE_URL}/api/projects`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'projects/list' },
    })
    check(res, { 'projects 200': (r) => r.status === 200 })
  } else if (roll < 0.96) {
    const res = http.post(
      `${BASE_URL}/api/agents`,
      JSON.stringify({
        name: `soak agent ${__VU}-${__ITER}-${Date.now()}`,
        description: 'Created during the soak test',
        icon: 'smart_toy',
        systemPrompt: 'You are a soak-test agent. Answer in one sentence.',
        tools: ['calculate'],
      }),
      {
        headers: jsonHeaders(data.cookie),
        tags: { endpoint: 'agents/create' },
      },
    )
    check(res, { 'soak agent created': (r) => r.status === 201 })
  } else {
    const res = http.get(`${BASE_URL}/api/projects`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'projects/list' },
    })
    check(res, { 'projects 200 again': (r) => r.status === 200 })
  }

  sleep(Math.random() * 3 + 1)
}
