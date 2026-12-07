import http from 'k6/http'
import { check, sleep } from 'k6'
import { Trend } from 'k6/metrics'
import {
  BASE_URL,
  createProject,
  sampleMarkdown,
  signIn,
} from '../lib/common.js'

/**
 * 09 — Document upload.
 *
 * Multipart upload to `POST /api/projects/:id/files`. The parser converts the
 * file to Markdown and stores it in SQLite; the payload is repeated to roughly
 * 60 KB so the test measures the conversion and SQLite write, not an empty
 * request. A trimmed copy (~4 KB) runs every fourth iteration to compare sizes.
 */
const uploadDuration = new Trend('upload_duration', true)

const largeDocument = Array.from(
  { length: 80 },
  (_, index) => `${sampleMarkdown}\n<!-- section ${index + 1} -->\n`,
).join('\n')
const smallDocument = sampleMarkdown

export const options = {
  scenarios: {
    uploads: {
      executor: 'constant-vus',
      vus: 8,
      duration: '3m',
    },
  },
  thresholds: {
    checks: ['rate>0.995'],
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500', 'p(99)<2500'],
    upload_duration: ['p(95)<1500'],
  },  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
  tags: { scenario: 'uploads' },
}

export function setup() {
  const cookie = signIn()
  const projectId = createProject(cookie, 'Upload load test')
  return { cookie, projectId }
}

export default function (data) {
  if (!data.projectId) return

  const large = __ITER % 4 !== 0
  const markdown = large ? largeDocument : smallDocument
  const payload = {
    file: http.file(
      markdown,
      `loadtest-${__VU}-${__ITER}-${large ? 'large' : 'small'}.md`,
      'text/markdown',
    ),
  }

  const started = Date.now()
  const res = http.post(
    `${BASE_URL}/api/projects/${data.projectId}/files`,
    payload,
    {
      headers: { Cookie: data.cookie },
      tags: { endpoint: 'projects/upload' },
      timeout: '30s',
    },
  )
  uploadDuration.add(Date.now() - started)

  check(res, {
    'upload 201': (r) => r.status === 201,
    'upload returns an id': (r) => Boolean(r.json('id')),
    'upload reports original size': (r) => Number(r.json('size')) > 0,
  })

  if (res.status === 201) {
    const fileId = res.json('id')
    const markdownRead = http.get(
      `${BASE_URL}/api/projects/${data.projectId}/files/${fileId}/markdown`,
      {
        headers: { Cookie: data.cookie },
        tags: { endpoint: 'projects/file-markdown' },
      },
    )
    check(markdownRead, {
      'stored markdown 200': (r) => r.status === 200,
      'stored markdown is markdown': (r) =>
        String(r.headers['Content-Type'] || '').includes('text/markdown'),
    })
  }

  sleep(Math.random() * 1.5 + 0.5)
}
