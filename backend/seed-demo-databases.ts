import 'dotenv/config'
import { resolve } from 'node:path'
import { seedDemoDatabases } from './demo-data'

const directory = resolve(process.cwd(), process.env.DEMO_DB_DIR ?? './data/demo')
const manifest = seedDemoDatabases(directory)

console.info(
  `Seeded ${manifest.databases.length} demo databases with ${manifest.userCountPerDatabase} users each in ${directory}`,
)
for (const database of manifest.databases) {
  const rows = Object.values(database.tables).reduce(
    (sum, count) => sum + count,
    0,
  )
  console.info(
    `  ${database.file.padEnd(15)} ${database.name.padEnd(12)} ${rows.toLocaleString('en-US')} rows`,
  )
}
console.info(`  ${'manifest.json'.padEnd(15)} ${'Index'.padEnd(12)} 3 databases`)
