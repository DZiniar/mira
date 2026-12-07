import http from 'k6/http'
import { check, sleep } from 'k6'
import {
  BASE_URL,
  jsonHeaders,
  ndjsonEvents,
  signIn,
} from '../lib/common.js'

/**
 * 12 — Mixed user journey.
 *
 * A weighted mix of what a signed-in visitor actually does: open the
 * dashboard, scroll conversations, create a project, check usage, send a mock
 * reply and load the agent marketplace. This is the number used in the README
 * when one figure has to stand for "the app under load".
 */
const prompts = [
  'How many support tickets are still open?',
  'Show revenue by product category.',
  'Which recruiter has the most applications?',
  'What does the attached project document say about uploads?',
]

export const options = {
  scenarios: {
    journey: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 30 },
        { duration: '3m', target: 60 },
        { duration: '4m', target: 120 },
        { duration: '2m', target: 120 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    checks: ['rate>0.99'],
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<800', 'p(99)<2000'],
    'http_req_duration{endpoint:chat/messages}': ['p(95)<6000'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'mixed' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const roll = Math.random()

  if (roll < 0.28) {
    const res = http.get(`${BASE_URL}/api/chat/threads`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'chat/threads' },
    })
    check(res, { 'threads 200': (r) => r.status === 200 })
  } else if (roll < 0.46) {
    const res = http.get(`${BASE_URL}/api/me`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'me' },
    })
    check(res, { 'me 200': (r) => r.status === 200 })
  } else if (roll < 0.58) {
    const res = http.get(`${BASE_URL}/api/projects`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'projects/list' },
    })
    check(res, { 'projects 200': (r) => r.status === 200 })
  } else if (roll < 0.7) {
    const res = http.get(`${BASE_URL}/api/usage/me?period=30d`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'usage/me' },
    })
    check(res, { 'usage 200': (r) => r.status === 200 })
  } else if (roll < 0.8) {
    const res = http.get(`${BASE_URL}/api/agents`, {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'agents/list' },
    })
    check(res, { 'agents 200': (r) => r.status === 200 })
  } else if (roll < 0.88) {
    const res = http.get(`${BASE_URL}/api/config`, {
      tags: { endpoint: 'config' },
    })
    check(res, { 'config 200': (r) => r.status === 200 })
  } else {
    const message = prompts[Math.floor(Math.random() * prompts.length)]
    const res = http.post(
      `${BASE_URL}/api/chat/messages`,
      JSON.stringify({ message, agentMode: 'mock', titleMode: 'prompt' }),
      {
        headers: jsonHeaders(data.cookie),
        tags: { endpoint: 'chat/messages' },
        timeout: '30s',
      },
    )
    const events = ndjsonEvents(res.body)
    check(res, {
      'reply 200': (r) => r.status === 200,
      'reply completes': () =>
        events.some(
          (event) => event.type === 'status' && event.status === 'completed',
        ),
    })
  }

  sleep(Math.random() * 1.8 + 0.4)
}
