import http from 'k6/http'
import { check, sleep } from 'k6'
import { Rate } from 'k6/metrics'
import {
  BASE_URL,
  DEMO_EMAIL,
  DEMO_PASSWORD,
  bodyJson,
  cookieHeader,
  unique,
} from '../lib/common.js'

/**
 * 03 — Authentication.
 *
 * Sign-in is the most expensive unauthenticated write (password hash + session
 * row). The scenario mixes the public demo login with fresh sign-ups, then
 * checks that the returned cookie actually works on `/api/me`.
 */
const signupRate = new Rate('signups_ok')

export const options = {
  scenarios: {
    sign_in: {
      executor: 'constant-arrival-rate',
      rate: 20,
      timeUnit: '1s',
      duration: '2m',
      preAllocatedVUs: 50,
      maxVUs: 120,
    },
  },
  thresholds: {
    checks: ['rate>0.99'],
    signups_ok: ['rate>0.98'],
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1200'],
    'http_req_duration{endpoint:auth/sign-in}': ['p(95)<450'],
    'http_req_duration{endpoint:auth/sign-up}': ['p(95)<900'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'auth' },
}

function collect(res) {
  return cookieHeader(res)
}

export default function () {
  if (Math.random() < 0.15) {
    const email = `${unique('loadtest')}@mira.test`
    const res = http.post(
      `${BASE_URL}/api/auth/sign-up/email`,
      JSON.stringify({
        email,
        password: 'k6-load-test-password',
        name: 'k6 load test',
      }),
      {
        headers: { 'Content-Type': 'application/json', Origin: BASE_URL },
        tags: { endpoint: 'auth/sign-up' },
      },
    )

    const ok = check(res, {
      'sign-up 200': (r) => r.status === 200,
      'sign-up returns a cookie': (r) =>
        Boolean(r.cookies['better-auth.session_token']),
    })
    signupRate.add(ok)

    if (ok) {
      const me = http.get(`${BASE_URL}/api/me`, {
        headers: { Cookie: collect(res) },
        tags: { endpoint: 'me' },
      })
      check(me, { 'new session is valid': (r) => r.status === 200 })
    }
  } else {
    const res = http.post(
      `${BASE_URL}/api/auth/sign-in/email`,
      JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
      {
        headers: { 'Content-Type': 'application/json', Origin: BASE_URL },
        tags: { endpoint: 'auth/sign-in' },
      },
    )

    const ok = check(res, {
      'sign-in 200': (r) => r.status === 200,
      'sign-in returns a user': (r) => Boolean(bodyJson(r)?.user?.id),
      'sign-in returns a cookie': (r) =>
        Boolean(r.cookies['better-auth.session_token']),
    })

    if (ok) {
      const me = http.get(`${BASE_URL}/api/me`, {
        headers: { Cookie: collect(res) },
        tags: { endpoint: 'me' },
      })
      check(me, { 'session cookie is accepted': (r) => r.status === 200 })
    }
  }

  sleep(Math.random() * 0.1)
}
