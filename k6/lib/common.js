import http from 'k6/http'
import { check } from 'k6'

/**
 * Shared helpers for the Mira API load tests.
 *
 * Every scenario talks to the same Hono API the frontend uses. The demo
 * account is created by the API on boot (`DEMO_ACCESS=true`), so the tests do
 * not need to provision a user. Override any of these with `-e`:
 *
 *   k6 run -e BASE_URL=https://mira.example.com -e DEMO_PASSWORD=secret ...
 */
export const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
export const DEMO_EMAIL = __ENV.DEMO_EMAIL || 'demo@mira.dev'
export const DEMO_PASSWORD = __ENV.DEMO_PASSWORD || 'mira-demo-2026'

/** JSON headers; `Origin` keeps Better Auth's CSRF check satisfied. */
export function jsonHeaders(cookie) {
  return {
    'Content-Type': 'application/json',
    Origin: BASE_URL,
    ...(cookie ? { Cookie: cookie } : {}),
  }
}

/** Turns a response's Set-Cookie jar into a `Cookie:` header value. */
export function cookieHeader(res) {
  const parts = []
  for (const name of Object.keys(res.cookies || {})) {
    for (const cookie of res.cookies[name]) {
      const value = cookie.value ?? cookie.Value
      if (value !== undefined) parts.push(`${name}=${value}`)
    }
  }
  return parts.join('; ')
}

/**
 * Signs in the shared demo user and returns the cookie header. Called once in
 * `setup()` for read/write scenarios that are not testing authentication.
 */
export function signIn(email = DEMO_EMAIL, password = DEMO_PASSWORD) {
  const res = http.post(
    `${BASE_URL}/api/auth/sign-in/email`,
    JSON.stringify({ email, password }),
    {
      headers: { 'Content-Type': 'application/json', Origin: BASE_URL },
      tags: { endpoint: 'auth/sign-in' },
    },
  )

  check(res, {
    'sign-in returns 200': (r) => r.status === 200,
    'sign-in sets a session cookie': (r) =>
      Boolean(r.cookies['better-auth.session_token']),
  })

  return cookieHeader(res)
}

/** Parses a JSON response without throwing on a non-JSON body. */
export function bodyJson(res) {
  try {
    return res.json()
  } catch (_error) {
    return null
  }
}

/** Splits an NDJSON stream body into events, ignoring keep-alive blanks. */
export function ndjsonEvents(body) {
  return String(body || '')
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch (_error) {
        return null
      }
    })
    .filter(Boolean)
}

/** True when the stream contains an event with this `type`. */
export function hasEvent(events, type) {
  return events.some((event) => event.type === type)
}

/** True when the stream finished with `{"type":"status","status":"completed"}`. */
export function completed(events) {
  return events.some(
    (event) => event.type === 'status' && event.status === 'completed',
  )
}

/** A unique suffix for rows created by concurrent virtual users. */
export function unique(prefix) {
  return `${prefix}-${__VU}-${__ITER}-${Date.now()}`
}

/** Creates a throwaway project and returns its id (or null when it failed). */
export function createProject(cookie, name = unique('loadtest-project')) {
  const res = http.post(
    `${BASE_URL}/api/projects`,
    JSON.stringify({ name, description: 'Created by k6' }),
    { headers: jsonHeaders(cookie), tags: { endpoint: 'projects/create' } },
  )

  check(res, { 'project created': (r) => r.status === 201 })
  const body = bodyJson(res)
  return body && body.id ? body.id : null
}

/** One line of Markdown used by the upload scenario. */
export const sampleMarkdown = `# Load test knowledge base

Mira answers only from attached project documents. This file exists so the
upload endpoint receives a realistic Markdown payload with headings, lists and
tables instead of a trivial byte string.

## Context

- Conversations are scoped to a project.
- The Document Analyst receives the project's Markdown with each run.
- Uploads are converted to Markdown before they reach SQLite.

## Numbers

| Metric | Value |
| --- | --- |
| Documents | 12 |
| Parts per document | 8 |
| Average part size | 1000 chars |

## Decision log

The first version stored originals on disk; the current one stores Markdown in
SQLite so a project is portable with the auth database. The parser rejects
empty files instead of leaving blank rows behind.
`
