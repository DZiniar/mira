import { extname } from 'node:path'
import mammoth from 'mammoth'
import { extractText } from 'unpdf'

/** A file that was read but has no text the stored Markdown could hold. */
export class ParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ParseError'
  }
}

/** Every extension an uploaded project file can have and still be parsed. */
export const markdownSourceExtensions = new Set([
  '.txt',
  '.md',
  '.pdf',
  '.docx',
])

/** Strips a BOM, unifies line endings and caps runs of blank lines. */
function normalizeMarkdown(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

async function pdfToMarkdown(bytes: Buffer): Promise<string> {
  const { text } = await extractText(new Uint8Array(bytes), {
    mergePages: false,
  })

  // Each page becomes its own block, separated by a thematic break, so page
  // boundaries stay visible after the PDF's layout is gone.
  const pages = text.map((page) => normalizeMarkdown(page)).filter(Boolean)
  return pages.join('\n\n---\n\n')
}

async function docxToMarkdown(bytes: Buffer): Promise<string> {
  // mammoth ships convertToMarkdown at runtime; its bundled typings only
  // describe convertToHtml.
  const convertToMarkdown = (
    mammoth as unknown as {
      convertToMarkdown: (input: { buffer: Buffer }) => Promise<{
        value: string
        messages: Array<{ type: string; message: string }>
      }>
    }
  ).convertToMarkdown

  const result = await convertToMarkdown({ buffer: bytes })

  for (const message of result.messages) {
    if (message.type === 'error') {
      console.warn(`docx: ${message.message}`)
    }
  }
  return normalizeMarkdown(result.value)
}

/**
 * Converts an uploaded project file to Markdown text. Plain text and Markdown
 * are already Markdown; DOCX keeps its headings, lists and tables through
 * Mammoth; PDF is read page by page with PDF.js.
 */
export async function fileToMarkdown(
  name: string,
  bytes: Buffer,
): Promise<string> {
  const extension = extname(name).toLowerCase()
  let markdown: string

  try {
    if (extension === '.pdf') {
      markdown = await pdfToMarkdown(bytes)
    } else if (extension === '.docx') {
      markdown = await docxToMarkdown(bytes)
    } else {
      markdown = normalizeMarkdown(bytes.toString('utf8'))
    }
  } catch (error) {
    throw new ParseError(
      `Could not read "${name}": ${(error as Error).message}`,
    )
  }

  if (!markdown) {
    throw new ParseError(
      `No text could be read from "${name}". Scanned documents are not supported.`,
    )
  }
  return markdown
}
