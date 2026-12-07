import http from 'k6/http'
import { check, sleep } from 'k6'
import { BASE_URL, bodyJson, signIn } from '../lib/common.js'

/**
 * 01 — Smoke.
 *
 * One virtual user walks the public surface once and proves the deployment is
 * reachable before any heavier test runs. This is the gate for CI and for the
 * deploy script: it fails on any non-2xx response.
 */
export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    checks: ['rate==1.0'],
    http_req_failed: ['rate==0'],
    http_req_duration: ['p(95)<150'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'smoke' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const health = http.get(`${BASE_URL}/api/health`, {
    tags: { endpoint: 'health' },
  })
  check(health, {
    'health is 200': (r) => r.status === 200,
    'health reports ok': (r) => bodyJson(r)?.ok === true,
  })

  const config = http.get(`${BASE_URL}/api/config`, {
    tags: { endpoint: 'config' },
  })
  check(config, {
    'config is 200': (r) => r.status === 200,
    'config exposes demo access': (r) => typeof bodyJson(r)?.demoAccess === 'boolean',
  })

  const me = http.get(`${BASE_URL}/api/me`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'me' },
  })
  check(me, {
    'me is 200': (r) => r.status === 200,
    'me returns a user id': (r) => Boolean(bodyJson(r)?.user?.id),
  })

  const threads = http.get(`${BASE_URL}/api/chat/threads`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'chat/threads' },
  })
  check(threads, {
    'threads is 200': (r) => r.status === 200,
    'threads returns an array': (r) => Array.isArray(bodyJson(r)?.threads),
  })

  sleep(1)
}
