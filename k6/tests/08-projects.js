import http from 'k6/http'
import { check, sleep } from 'k6'
import { Trend } from 'k6/metrics'
import {
  BASE_URL,
  bodyJson,
  createProject,
  jsonHeaders,
  signIn,
  unique,
} from '../lib/common.js'

/**
 * 08 — Project CRUD.
 *
 * Creating a project, listing it and reading the detail is the lightest write
 * path. The list query counts conversations per project, so this scenario also
 * measures how the N+1 count behaves as projects accumulate.
 */
const createDuration = new Trend('project_create_duration', true)
const detailDuration = new Trend('project_detail_duration', true)

export const options = {
  scenarios: {
    projects: {
      executor: 'constant-vus',
      vus: 15,
      duration: '4m',
    },
  },
  thresholds: {
    checks: ['rate>0.998'],
    http_req_failed: ['rate<0.005'],
    http_req_duration: ['p(95)<250', 'p(99)<600'],
    project_create_duration: ['p(95)<250'],
    project_detail_duration: ['p(95)<180'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'projects' },
}

export function setup() {
  return { cookie: signIn() }
}

export default function (data) {
  const started = Date.now()
  const projectId = createProject(data.cookie, unique('Load test project'))
  createDuration.add(Date.now() - started)

  if (!projectId) {
    sleep(1)
    return
  }

  const detailStart = Date.now()
  const detail = http.get(`${BASE_URL}/api/projects/${projectId}`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'projects/detail' },
  })
  detailDuration.add(Date.now() - detailStart)

  check(detail, {
    'project detail 200': (r) => r.status === 200,
    'project detail has files': (r) => Array.isArray(bodyJson(r)?.files),
    'project detail has threads': (r) => Array.isArray(bodyJson(r)?.threads),
  })

  const list = http.get(`${BASE_URL}/api/projects`, {
    headers: { Cookie: data.cookie },
    tags: { endpoint: 'projects/list' },
  })
  check(list, {
    'project list 200': (r) => r.status === 200,
    'project list contains created id': (r) =>
      (bodyJson(r)?.projects || []).some((project) => project.id === projectId),
  })

  // Occasionally start a project-scoped conversation.
  if (Math.random() < 0.25) {
    const chat = http.post(
      `${BASE_URL}/api/chat/messages`,
      JSON.stringify({
        message: 'What documents are attached to this project?',
        projectId,
        agentId: 'documents',
        agentMode: 'mock',
      }),
      {
        headers: jsonHeaders(data.cookie),
        tags: { endpoint: 'chat/messages' },
        timeout: '30s',
      },
    )
    check(chat, { 'project chat 200': (r) => r.status === 200 })
  }

  sleep(Math.random() * 1.2 + 0.3)
}
