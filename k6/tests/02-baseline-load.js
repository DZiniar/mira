import http from 'k6/http'
import { check, sleep } from 'k6'
import { BASE_URL, signIn } from '../lib/common.js'

/**
 * 02 — Baseline load.
 *
 * The cheapest read paths under steady traffic: liveness, public config and the
 * signed-in identity. Numbers here are the reference line every other scenario
 * is compared against.
 */
export const options = {
  scenarios: {
    baseline: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 25 },
        { duration: '2m', target: 50 },
        { duration: '2m', target: 50 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    checks: ['rate>0.999'],
    http_req_failed: ['rate<0.001'],
    http_req_duration: ['p(95)<100', 'p(99)<250'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'baseline' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const roll = Math.random()

  if (roll < 0.45) {
    const res = http.get(`${BASE_URL}/api/health`, {
      tags: { endpoint: 'health' },
    })
    check(res, { 'health 200': (r) => r.status === 200 })
  } else if (roll < 0.7) {
    const res = http.get(`${BASE_URL}/api/config`, {
      tags: { endpoint: 'config' },
    })
    check(res, { 'config 200': (r) => r.status === 200 })
  } else {
    const res = http.get(`${BASE_URL}/api/me`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'me' },
    })
    check(res, { 'me 200': (r) => r.status === 200 })
  }

  sleep(Math.random() * 0.8 + 0.2)
}
