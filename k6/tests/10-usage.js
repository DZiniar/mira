import http from 'k6/http'
import { check, sleep } from 'k6'
import { Trend } from 'k6/metrics'
import { BASE_URL, bodyJson, signIn } from '../lib/common.js'

/**
 * 10 — Usage and billing.
 *
 * `/dashboard/usage` asks for one of three periods and can export a CSV. The
 * response is aggregated in SQLite from stored message usage, so the 90-day
 * window is measurably slower than 7 days. The scenario requests all of them
 * in proportion to how the page is used.
 */
const usageDuration = new Trend('usage_duration', true)
const exportDuration = new Trend('usage_export_duration', true)

export const options = {
  scenarios: {
    usage: {
      executor: 'constant-vus',
      vus: 25,
      duration: '3m',
    },
  },
  thresholds: {
    checks: ['rate>0.998'],
    http_req_failed: ['rate<0.005'],
    http_req_duration: ['p(95)<350', 'p(99)<800'],
    usage_duration: ['p(95)<300'],
    usage_export_duration: ['p(95)<500'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'usage' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const roll = Math.random()
  const period = roll < 0.5 ? '30d' : roll < 0.8 ? '7d' : '90d'

  const started = Date.now()
  const usage = http.get(`${BASE_URL}/api/usage/me?period=${period}`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'usage/me', period },
  })
  usageDuration.add(Date.now() - started)

  check(usage, {
    'usage 200': (r) => r.status === 200,
    'usage has totals': (r) => typeof bodyJson(r)?.totals === 'object',
    'usage has a budget': (r) => typeof bodyJson(r)?.budget === 'object',
  })

  if (Math.random() < 0.2) {
    const exportStart = Date.now()
    const exported = http.get(
      `${BASE_URL}/api/usage/me/export?period=${period}`,
      {
        headers: { Cookie: data.cookie },
        tags: { endpoint: 'usage/export' },
      },
    )
    exportDuration.add(Date.now() - exportStart)

    check(exported, {
      'export 200': (r) => r.status === 200,
      'export is csv': (r) =>
        String(r.headers['Content-Type'] || '').includes('text/csv'),
      'export has a header row': (r) =>
        String(r.body || '').startsWith('Date,Conversation,Model'),
    })
  }

  sleep(Math.random() * 1 + 0.3)
}
