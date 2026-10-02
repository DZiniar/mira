import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import type { AppEnv } from '../middleware/session'
import {
  markdownName,
  prepareProjectUpload,
  removeProjectUpload,
  UploadError,
} from '../file-storage'
import {
  addProjectFile,
  createProject,
  deleteProjectFile,
  findProjectFile,
  getProject,
  getProjectFileMarkdown,
  listProjects,
  ownsProject,
} from '../project-store'

/** Sends UTF-8 names safely while keeping an ASCII fallback for old clients. */
function contentDisposition(name: string): string {
  const fallback = name
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_')
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`
}

/**
 * Projects group conversations. The page lists projects, creates one, and
 * reads a single project with its chats; chats themselves stay in the chat API
 * and only carry `projectId`. Project files are uploaded to the project route
 * and their bytes are kept outside SQLite.
 */
export const projectRoutes = new Hono<AppEnv>()
  .get('/', (c) => {
    const session = c.get('session')!
    return c.json({ projects: listProjects(session.user.id) })
  })
  .post(
    '/',
    zValidator(
      'json',
      z.object({
        name: z.string().trim().min(1).max(80),
        description: z.string().trim().max(500).default(''),
      }),
    ),
    (c) => {
      const session = c.get('session')!
      const { name, description } = c.req.valid('json')
      return c.json(createProject(session.user.id, name, description), 201)
    },
  )
  .get('/:projectId', (c) => {
    const session = c.get('session')!
    const project = getProject(session.user.id, c.req.param('projectId'))

    if (!project) {
      return c.json({ error: 'Project not found.' }, 404)
    }
    return c.json(project)
  })
  .post('/:projectId/files', async (c) => {
    const session = c.get('session')!
    const projectId = c.req.param('projectId')

    if (!ownsProject(session.user.id, projectId)) {
      return c.json({ error: 'Project not found.' }, 404)
    }

    let body: Record<string, string | File | (string | File)[]>
    try {
      body = await c.req.parseBody()
    } catch {
      return c.json({ error: 'Send the file as multipart form data.' }, 400)
    }

    const uploaded = body.file
    const file = Array.isArray(uploaded) ? uploaded[0] : uploaded
    if (!file || typeof file === 'string') {
      return c.json({ error: 'Attach a file in the "file" field.' }, 400)
    }

    try {
      const stored = await prepareProjectUpload(file)
      return c.json(
        addProjectFile(session.user.id, projectId, stored),
        201,
      )
    } catch (error) {
      if (error instanceof UploadError) {
        return c.json({ error: error.message }, error.status)
      }
      throw error
    }
  })
  .get('/:projectId/files/:fileId/markdown', (c) => {
    const session = c.get('session')!
    const markdown = getProjectFileMarkdown(
      session.user.id,
      c.req.param('projectId'),
      c.req.param('fileId'),
    )

    if (markdown === null) {
      return c.json({ error: 'File not found.' }, 404)
    }

    return c.body(markdown, 200, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    })
  })
  .get('/:projectId/files/:fileId/download', async (c) => {
    const session = c.get('session')!
    const file = findProjectFile(
      session.user.id,
      c.req.param('projectId'),
      c.req.param('fileId'),
    )

    if (!file) {
      return c.json({ error: 'File not found.' }, 404)
    }

    const markdown = getProjectFileMarkdown(
      session.user.id,
      c.req.param('projectId'),
      file.id,
    )
    if (markdown === null) {
      return c.json({ error: 'File not found.' }, 404)
    }

    // The document exists only as Markdown, so it downloads under its `.md`
    // name even when it was uploaded as a PDF or DOCX.
    const name = markdownName(file.name)
    return c.body(markdown, 200, {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Length': String(Buffer.byteLength(markdown)),
      'Content-Disposition': contentDisposition(name),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    })
  })
  .delete('/:projectId/files/:fileId', async (c) => {
    const session = c.get('session')!
    const file = deleteProjectFile(
      session.user.id,
      c.req.param('projectId'),
      c.req.param('fileId'),
    )

    if (!file) {
      return c.json({ error: 'File not found.' }, 404)
    }

    if (file.storageKey) {
      await removeProjectUpload(file.storageKey)
    }
    return c.body(null, 204)
  })
