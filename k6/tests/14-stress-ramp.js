import http from 'k6/http'
import { check, sleep } from 'k6'
import { Trend } from 'k6/metrics'
import {
  BASE_URL,
  bodyJson,
  jsonHeaders,
  signIn,
} from '../lib/common.js'

/**
 * 14 — Stress ramp.
 *
 * Ramps in 50-VU steps every three minutes until the API degrades. This is the
 * only scenario expected to fail its latency threshold: the point is to record
 * the knee of the curve, the first status code that appears (SQLITE_BUSY,
 * 502 from Caddy, or a timeout) and whether the process stays up.
 *
 * Run against staging, never production: after the knee, SQLite writers queue
 * and the node will spend a few minutes recovering.
 */
const knee = new Trend('stress_knee_vus', false)

export const options = {
  scenarios: {
    stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '3m', target: 50 },
        { duration: '3m', target: 100 },
        { duration: '3m', target: 150 },
        { duration: '3m', target: 200 },
        { duration: '3m', target: 250 },
        { duration: '3m', target: 300 },
        { duration: '3m', target: 400 },
        { duration: '2m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    checks: ['rate>0.90'],
    http_req_failed: ['rate<0.10'],
    http_req_duration: ['p(95)<2500'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'stress' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const roll = Math.random()

  if (roll < 0.35) {
    const res = http.get(`${BASE_URL}/api/health`, {
      tags: { endpoint: 'health' },
      timeout: '10s',
    })
    check(res, { 'health alive': (r) => r.status === 200 })
  } else if (roll < 0.6) {
    const res = http.get(`${BASE_URL}/api/chat/threads`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'chat/threads' },
      timeout: '10s',
    })
    check(res, { 'threads readable': (r) => r.status === 200 })
  } else if (roll < 0.8) {
    const res = http.get(`${BASE_URL}/api/usage/me?period=30d`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'usage/me' },
      timeout: '10s',
    })
    check(res, { 'usage readable': (r) => r.status === 200 })
  } else {
    const res = http.post(
      `${BASE_URL}/api/chat/messages`,
      JSON.stringify({
        message: 'Stress probe: list the connected databases.',
        agentMode: 'mock',
        titleMode: 'prompt',
      }),
      {
        headers: jsonHeaders(data.cookie),
        tags: { endpoint: 'chat/messages' },
        timeout: '20s',
      },
    )
    const body = bodyJson(res)
    check(res, {
      'reply stream 200': (r) => r.status === 200,
      'reply is not an error page': () => body === null || !body.error,
    })
  }

  knee.add(__VU)

  sleep(Math.random() * 1.2 + 0.2)
}
