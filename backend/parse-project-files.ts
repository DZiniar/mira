import { readProjectUpload } from './file-storage'
import { fileToMarkdown } from './markdown'
import {
  initProjectsSchema,
  listFilesWithoutMarkdown,
  setProjectFileMarkdown,
} from './project-store'

/**
 * One-off backfill: reads every uploaded file that has no Markdown copy yet,
 * parses it and writes the text into `project_files.markdown`.
 *
 *   npm run parse:files
 */
initProjectsSchema()

const files = listFilesWithoutMarkdown()
if (files.length === 0) {
  console.info('Every project file already has a Markdown copy.')
  process.exit(0)
}

let parsed = 0
let failed = 0

for (const file of files) {
  try {
    const bytes = await readProjectUpload(file.storageKey)
    const markdown = await fileToMarkdown(file.name, bytes)
    setProjectFileMarkdown(file.id, markdown)
    parsed += 1
    console.info(`parsed ${file.name} (${markdown.length} chars)`)
  } catch (error) {
    failed += 1
    console.error(`skipped ${file.name}: ${(error as Error).message}`)
  }
}

console.info(`${parsed} parsed, ${failed} skipped.`)
if (failed > 0) process.exitCode = 1
