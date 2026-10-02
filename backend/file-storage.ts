import { readFile, unlink } from 'node:fs/promises'
import { basename, extname, resolve, sep } from 'node:path'
import { config } from './config'
import { fileToMarkdown, ParseError } from './markdown'

/** The parts of a multipart `File` the upload path needs. */
export type UploadInput = {
  name: string
  size: number
  arrayBuffer: () => Promise<ArrayBuffer>
}

export type StoredUpload = {
  /** The document's name once it is Markdown. */
  name: string
  mimeType: string
  /** Size of the original upload in bytes, kept for the file row. */
  size: number
  /** The document's text as Markdown, ready to be stored in SQLite. */
  markdown: string
}

/** An upload rejected before its text is stored. */
export class UploadError extends Error {
  status: 400 | 413 | 415 | 422

  constructor(message: string, status: 400 | 413 | 415 | 422) {
    super(message)
    this.name = 'UploadError'
    this.status = status
  }
}

/** Project files are limited to plain text, Markdown and two document formats. */
const allowedExtensions = new Set(['.txt', '.md', '.pdf', '.docx'])

/**
 * Uploads become plain Markdown documents: the original bytes are converted
 * and dropped, so `.pdf` and `.docx` are renamed to `.md`.
 */
export function markdownName(name: string): string {
  const extension = extname(name)
  return `${basename(name, extension)}.md`
}

/** Converts one upload to Markdown without keeping the original file. */
export async function prepareProjectUpload(
  file: UploadInput,
): Promise<StoredUpload> {
  if (file.size <= 0) {
    throw new UploadError('The file is empty.', 400)
  }
  if (file.size > config.maxUploadBytes) {
    const megabytes = Math.round(config.maxUploadBytes / 1024 / 1024)
    throw new UploadError(`Files must be ${megabytes} MB or smaller.`, 413)
  }

  const name = file.name.trim().split(/[\\/]/).pop() || 'file'
  const extension = extname(name).toLowerCase()

  if (!allowedExtensions.has(extension)) {
    throw new UploadError(
      'Only .txt, .md, .pdf and .docx files can be uploaded.',
      415,
    )
  }

  const bytes = Buffer.from(await file.arrayBuffer())

  let markdown: string
  try {
    markdown = await fileToMarkdown(name, bytes)
  } catch (error) {
    if (error instanceof ParseError) {
      throw new UploadError(error.message, 422)
    }
    throw error
  }

  return {
    name: markdownName(name),
    mimeType: 'text/markdown',
    size: file.size,
    markdown,
  }
}

/**
 * Reads an original file saved before uploads became Markdown-only.
 * Used by the `parse:files` backfill; new uploads never touch the disk.
 */
export function readProjectUpload(storageKey: string): Promise<Buffer> {
  return readFile(uploadPath(storageKey))
}

/** Removes a legacy original from disk, ignoring a file that is already gone. */
export async function removeProjectUpload(storageKey: string): Promise<void> {
  try {
    await unlink(uploadPath(storageKey))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}

/** Resolves a stored key under the upload root and refuses any escape. */
function uploadPath(storageKey: string): string {
  const uploadRoot = resolve(process.cwd(), config.uploadDir)
  const path = resolve(uploadRoot, storageKey)
  if (path !== uploadRoot && !path.startsWith(uploadRoot + sep)) {
    throw new Error('Upload path escapes the upload directory.')
  }
  return path
}

