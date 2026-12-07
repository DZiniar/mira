import http from 'k6/http'
import { check, sleep } from 'k6'
import { BASE_URL, signIn } from '../lib/common.js'

/**
 * 13 — Spike.
 *
 * A quiet baseline, then 300 virtual users in thirty seconds, held for two
 * minutes, then dropped. The goal is not to find the ceiling but to prove the
 * API recovers: the health endpoint and session reads must stay available while
 * the queue drains, and the post-spike window must return to baseline latency.
 */
export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-vus',
      startVUs: 10,
      stages: [
        { duration: '1m', target: 10 },
        { duration: '30s', target: 300 },
        { duration: '2m', target: 300 },
        { duration: '30s', target: 10 },
        { duration: '1m', target: 10 },
        { duration: '20s', target: 0 },
      ],
      gracefulRampDown: '20s',
    },
  },
  thresholds: {
    checks: ['rate>0.97'],
    http_req_failed: ['rate<0.03'],
    http_req_duration: ['p(95)<1500', 'p(99)<4000'],
    'http_req_duration{endpoint:health}': ['p(95)<50'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'spike' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const roll = Math.random()

  if (roll < 0.5) {
    const res = http.get(`${BASE_URL}/api/health`, {
      tags: { endpoint: 'health' },
    })
    check(res, {
      'health 200': (r) => r.status === 200,
      'health is fast enough': (r) => r.timings.duration < 1000,
    })
  } else if (roll < 0.8) {
    const res = http.get(`${BASE_URL}/api/me`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'me' },
    })
    check(res, { 'me 200': (r) => r.status === 200 })
  } else {
    const res = http.get(`${BASE_URL}/api/chat/threads`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'chat/threads' },
    })
    check(res, { 'threads 200': (r) => r.status === 200 })
  }

  sleep(Math.random() * 0.5)
}
