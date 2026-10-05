import { randomUUID } from 'node:crypto'
import { db } from './db'
import { listChatThreads, type ChatThreadSummary } from './chat-store'

export type ProjectSummary = {
  id: string
  name: string
  description: string
  createdAt: number
  updatedAt: number
  /** Number of conversations saved in the project. */
  chatCount: number
}

/** A file uploaded to a project, stored only as Markdown in SQLite. */
export type ProjectFile = {
  id: string
  name: string
  mimeType: string
  /** Size of the original upload in bytes. */
  size: number
  createdAt: number
}

/** File metadata plus the key of an original saved before Markdown-only uploads. */
export type ProjectFileRecord = ProjectFile & {
  storageKey: string
}

export type ProjectDetail = ProjectSummary & {
  threads: ChatThreadSummary[]
  files: ProjectFile[]
}

/** One project file as the Document Analyst agent receives it. */
export type AgentKnowledgeDocument = {
  id: string
  name: string
  /** Markdown text, cut when the project is larger than the run budget. */
  markdown: string
  /** True when the file was cut by the character budget. */
  truncated: boolean
}

/**
 * Project documents shipped with a Document Analyst run. Auth and ownership are
 * resolved here, so the Python service never reads the auth database.
 */
export type AgentKnowledge = {
  id: string
  name: string
  documents: AgentKnowledgeDocument[]
  /** True when files were left out by the file-count or size budget. */
  truncated: boolean
}

/** Projects group conversations around one piece of work. */
export function initProjectsSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS projects_user_updated
      ON projects (user_id, updated_at DESC);

    CREATE TABLE IF NOT EXISTS project_files (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      storage_key TEXT NOT NULL,
      markdown TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS project_files_project_created
      ON project_files (project_id, created_at DESC);
  `)

  // Databases created before files were parsed keep their rows: add the
  // Markdown column in place and let the backfill script fill it.
  const columns = db
    .prepare('PRAGMA table_info(project_files)')
    .all() as Array<{ name: string }>

  if (!columns.some((column) => column.name === 'markdown')) {
    db.exec(
      "ALTER TABLE project_files ADD COLUMN markdown TEXT NOT NULL DEFAULT ''",
    )
  }
}

type ProjectRow = {
  id: string
  name: string
  description: string
  created_at: number
  updated_at: number
  chat_count: number
}

function toSummary(row: ProjectRow): ProjectSummary {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    chatCount: row.chat_count,
  }
}

const projectSelect = `
  SELECT p.id, p.name, p.description, p.created_at, p.updated_at,
         (SELECT COUNT(*) FROM chat_threads t
           WHERE t.project_id = p.id) AS chat_count
    FROM projects p
`

/** Newest projects first, each with the number of conversations inside. */
export function listProjects(userId: string): ProjectSummary[] {
  const rows = db
    .prepare(
      `${projectSelect}
        WHERE p.user_id = ?
        ORDER BY p.updated_at DESC`,
    )
    .all(userId) as ProjectRow[]

  return rows.map(toSummary)
}

/** True when the project exists and belongs to the user. */
export function ownsProject(userId: string, projectId: string): boolean {
  const row = db
    .prepare('SELECT 1 FROM projects WHERE id = ? AND user_id = ?')
    .get(projectId, userId)
  return Boolean(row)
}

/** One project with its conversations, or `null` if it is not the user's. */
export function getProject(
  userId: string,
  projectId: string,
): ProjectDetail | null {
  const row = db
    .prepare(`${projectSelect} WHERE p.id = ? AND p.user_id = ?`)
    .get(projectId, userId) as ProjectRow | undefined

  if (!row) return null

  return {
    ...toSummary(row),
    threads: listChatThreads(userId, 100, projectId),
    files: listProjectFiles(projectId),
  }
}

/**
 * Documents of one project for the Document Analyst, bounded by the run
 * budget. Returns `null` when the project is not the user's.
 */
export function getProjectKnowledge(
  userId: string,
  projectId: string,
  { maxChars, maxFiles }: { maxChars: number; maxFiles: number },
): AgentKnowledge | null {
  const project = db
    .prepare('SELECT id, name FROM projects WHERE id = ? AND user_id = ?')
    .get(projectId, userId) as { id: string; name: string } | undefined

  if (!project) return null

  const fileLimit = Math.max(1, Math.floor(maxFiles))
  const charLimit = Math.max(1000, Math.floor(maxChars))

  // `substr` keeps a large upload from being read into memory in full; the
  // exact per-file cut is decided below against the remaining budget. One
  // extra row tells whether the file limit trimmed the project.
  const rows = db
    .prepare(
      `SELECT id, name, length(markdown) AS char_count,
              substr(markdown, 1, ?) AS markdown
         FROM project_files
        WHERE project_id = ? AND user_id = ? AND markdown <> ''
        ORDER BY created_at ASC, rowid ASC
        LIMIT ?`,
    )
    .all(charLimit, projectId, userId, fileLimit + 1) as Array<{
    id: string
    name: string
    char_count: number
    markdown: string
  }>

  const documents: AgentKnowledgeDocument[] = []
  let remaining = charLimit
  let truncated = rows.length > fileLimit

  for (const row of rows.slice(0, fileLimit)) {
    if (remaining <= 0) {
      truncated = true
      break
    }

    const cut = row.char_count > remaining
    documents.push({
      id: row.id,
      name: row.name,
      markdown: row.markdown.slice(0, remaining),
      truncated: cut,
    })
    remaining -= Math.min(row.char_count, remaining)

    if (cut) {
      truncated = true
      break
    }
  }

  return {
    id: project.id,
    name: project.name,
    documents,
    truncated,
  }
}

type ProjectFileRow = {
  id: string
  name: string
  mime_type: string
  size: number
  storage_key: string
  created_at: number
}

function toFile(row: ProjectFileRow): ProjectFile {
  return {
    id: row.id,
    name: row.name,
    mimeType: row.mime_type,
    size: row.size,
    createdAt: row.created_at,
  }
}

const fileSelect = `
  SELECT id, name, mime_type, size, storage_key, created_at
    FROM project_files
`

/** Files attached to a project, newest first. */
export function listProjectFiles(projectId: string): ProjectFile[] {
  const rows = db
    .prepare(
      `${fileSelect}
        WHERE project_id = ?
        ORDER BY created_at DESC`,
    )
    .all(projectId) as ProjectFileRow[]

  return rows.map(toFile)
}

/** Stores the metadata and Markdown of an uploaded file and bumps the project. */
export function addProjectFile(
  userId: string,
  projectId: string,
  file: {
    name: string
    mimeType: string
    size: number
    markdown: string
  },
): ProjectFile {
  const id = randomUUID()
  const now = Date.now()

  // `storage_key` stays in the schema for rows saved before uploads became
  // Markdown-only; new files keep an empty value instead of a path on disk.
  db.prepare(
    `INSERT INTO project_files
       (id, project_id, user_id, name, mime_type, size, storage_key, markdown, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    projectId,
    userId,
    file.name,
    file.mimeType,
    file.size,
    '',
    file.markdown,
    now,
  )

  touchProject(projectId)

  return {
    id,
    name: file.name,
    mimeType: file.mimeType,
    size: file.size,
    createdAt: now,
  }
}

/** One file of the user's project, including any legacy path on disk. */
export function findProjectFile(
  userId: string,
  projectId: string,
  fileId: string,
): ProjectFileRecord | null {
  const row = db
    .prepare(
      `${fileSelect}
        WHERE id = ? AND project_id = ? AND user_id = ?`,
    )
    .get(fileId, projectId, userId) as ProjectFileRow | undefined

  if (!row) return null
  return { ...toFile(row), storageKey: row.storage_key }
}

/** The Markdown copy of one file, or `null` if the file is not the user's. */
export function getProjectFileMarkdown(
  userId: string,
  projectId: string,
  fileId: string,
): string | null {
  const row = db
    .prepare(
      `SELECT markdown
         FROM project_files
        WHERE id = ? AND project_id = ? AND user_id = ?`,
    )
    .get(fileId, projectId, userId) as { markdown: string } | undefined

  return row ? row.markdown : null
}

/** Deletes a file record and returns it so the caller can remove the bytes. */
export function deleteProjectFile(
  userId: string,
  projectId: string,
  fileId: string,
): ProjectFileRecord | null {
  const file = findProjectFile(userId, projectId, fileId)
  if (!file) return null

  db.prepare(
    'DELETE FROM project_files WHERE id = ? AND project_id = ? AND user_id = ?',
  ).run(fileId, projectId, userId)
  touchProject(projectId)

  return file
}

/** A stored file whose Markdown copy has not been written yet. */
export type UnparsedProjectFile = {
  id: string
  name: string
  storageKey: string
}

/** Every uploaded file without Markdown, for the one-off backfill. */
export function listFilesWithoutMarkdown(): UnparsedProjectFile[] {
  return db
    .prepare(
      `SELECT id, name, storage_key AS storageKey
         FROM project_files
        WHERE markdown = ''
        ORDER BY created_at ASC`,
    )
    .all() as UnparsedProjectFile[]
}

/** Writes the Markdown copy of one file, leaving the project untouched. */
export function setProjectFileMarkdown(id: string, markdown: string): void {
  db.prepare('UPDATE project_files SET markdown = ? WHERE id = ?').run(
    markdown,
    id,
  )
}

function touchProject(projectId: string): void {
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
    Date.now(),
    projectId,
  )
}

export function createProject(
  userId: string,
  name: string,
  description: string,
): ProjectSummary {
  const id = randomUUID()
  const now = Date.now()

  db.prepare(
    `INSERT INTO projects (id, user_id, name, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, name, description, now, now)

  return {
    id,
    name,
    description,
    createdAt: now,
    updatedAt: now,
    chatCount: 0,
  }
}
