import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { config } from './config'

const databaseFile = resolve(process.cwd(), config.databasePath)
mkdirSync(dirname(databaseFile), { recursive: true })

/**
 * One SQLite connection shared by Better Auth and the chat store, so auth
 * sessions and conversations live in the same file.
 */
export const db = new Database(databaseFile)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')
