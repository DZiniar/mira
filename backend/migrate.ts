import { getMigrations } from 'better-auth/db/migration'
import { auth } from './auth'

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
console.info('Auth schema is up to date.')
