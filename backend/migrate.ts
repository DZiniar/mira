import { getMigrations } from 'better-auth/db/migration'
import { auth } from './auth'
import { initChatSchema } from './chat-store'
import { initProjectsSchema } from './project-store'
import { initUserAgentsSchema } from './user-agent-store'

const { runMigrations, toBeCreated, toBeAdded } = await getMigrations(
  auth.options,
)

for (const table of toBeCreated) {
  console.info(`create table ${table.table}`)
}
for (const table of toBeAdded) {
  console.info(`add columns to ${table.table}`)
}

await runMigrations()
initChatSchema()
initProjectsSchema()
initUserAgentsSchema()
console.info('Auth and chat schemas are up to date.')
