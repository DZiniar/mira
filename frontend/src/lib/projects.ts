import { useCallback, useEffect, useState } from 'react'
import type { ChatThreadSummary } from './chat-threads'

const apiBase = import.meta.env.VITE_API_URL ?? ''

export type ProjectSummary = {
  id: string
  name: string
  description: string
  createdAt: number
  updatedAt: number
  /** Number of conversations saved in the project. */
  chatCount: number
}

/** File types a project accepts; the server enforces the same list. */
export const PROJECT_FILE_ACCEPT = '.txt,.md,.pdf,.docx'

/** True for a file the project upload endpoint will accept. */
export function isAllowedProjectFile(file: File): boolean {
  return /\.(txt|md|pdf|docx)$/i.test(file.name)
}

/** A file uploaded to a project; only its Markdown text is stored. */
export type ProjectFile = {
  id: string
  name: string
  mimeType: string
  /** Size of the original upload in bytes. */
  size: number
  createdAt: number
}

export type ProjectDetail = ProjectSummary & {
  threads: ChatThreadSummary[]
  files: ProjectFile[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    credentials: 'include',
    ...init,
  })

  if (!response.ok) {
    throw new Error(`Projects request failed: ${response.status}`)
  }
  return response.json() as Promise<T>
}

export async function fetchProjects(): Promise<ProjectSummary[]> {
  const payload = await request<{ projects: ProjectSummary[] }>('/api/projects')
  return payload.projects
}

export async function fetchProject(projectId: string): Promise<ProjectDetail> {
  return request<ProjectDetail>(`/api/projects/${projectId}`)
}

export async function createProject(input: {
  name: string
  description: string
}): Promise<ProjectSummary> {
  return request<ProjectSummary>('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

/** Uploads one file to a project. The browser sets the multipart boundary. */
export async function uploadProjectFile(
  projectId: string,
  file: File,
): Promise<ProjectFile> {
  const body = new FormData()
  body.append('file', file)

  const response = await fetch(
    `${apiBase}/api/projects/${projectId}/files`,
    { method: 'POST', credentials: 'include', body },
  )

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string
    } | null
    throw new Error(payload?.error ?? 'Upload failed.')
  }
  return response.json() as Promise<ProjectFile>
}

export async function deleteProjectFile(
  projectId: string,
  fileId: string,
): Promise<void> {
  const response = await fetch(
    `${apiBase}/api/projects/${projectId}/files/${fileId}`,
    { method: 'DELETE', credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Could not delete the file: ${response.status}`)
  }
}

/** Downloads through `fetch` so the session cookie is always sent. */
export async function downloadProjectFile(
  projectId: string,
  file: ProjectFile,
): Promise<void> {
  const response = await fetch(
    `${apiBase}/api/projects/${projectId}/files/${file.id}/download`,
    { credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Could not download the file: ${response.status}`)
  }

  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  // Uploads are kept only as Markdown, so legacy `.pdf`/`.docx` rows still
  // download as the `.md` document they became.
  link.download = /\.md$/i.test(file.name)
    ? file.name
    : `${file.name.replace(/\.[^.]+$/, '')}.md`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Reads the Markdown copy the server stored for a file. */
export async function fetchProjectFileMarkdown(
  projectId: string,
  fileId: string,
): Promise<string> {
  const response = await fetch(
    `${apiBase}/api/projects/${projectId}/files/${fileId}/markdown`,
    { credentials: 'include' },
  )

  if (!response.ok) {
    throw new Error(`Could not load the Markdown: ${response.status}`)
  }
  return response.text()
}

/** All projects of the signed-in user, newest first. */
export function useProjects(): {
  projects: ProjectSummary[]
  error: string | null
  loading: boolean
  /** Refetches the list without flashing the skeleton over existing cards. */
  reload: () => void
} {
  const [projects, setProjects] = useState<ProjectSummary[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [revision, setRevision] = useState(0)

  const reload = useCallback(() => {
    setRevision((value) => value + 1)
  }, [])

  useEffect(() => {
    let cancelled = false

    fetchProjects().then(
      (next) => {
        if (cancelled) return
        setProjects(next)
        setError(null)
        setLoading(false)
      },
      () => {
        if (cancelled) return
        setError('Could not load projects.')
        setLoading(false)
      },
    )

    return () => {
      cancelled = true
    }
  }, [revision])

  return { projects, error, loading, reload }
}
