import http from 'k6/http'
import { check, sleep } from 'k6'
import { BASE_URL, signIn } from '../lib/common.js'

/**
 * 04 — Session reads.
 *
 * Every API request resolves the Better Auth session before it reaches a
 * route. This scenario measures that middleware in isolation: `/api/me` twice
 * and `/api/config` once per iteration.
 */
export const options = {
  scenarios: {
    session_reads: {
      executor: 'constant-vus',
      vus: 60,
      duration: '3m',
    },
  },
  thresholds: {
    checks: ['rate>0.999'],
    http_req_failed: ['rate<0.001'],
    http_req_duration: ['p(95)<80', 'p(99)<200'],
    'http_req_duration{endpoint:me}': ['p(95)<80'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'session' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const me = http.get(`${BASE_URL}/api/me`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'me' },
  })
  check(me, {
    'me 200': (r) => r.status === 200,
    'me has session': (r) => Boolean(r.json('session.id')),
  })

  const config = http.get(`${BASE_URL}/api/config`, {
    tags: { endpoint: 'config' },
  })
  check(config, { 'config 200': (r) => r.status === 200 })

  sleep(Math.random() * 0.3 + 0.1)
}
