import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { USER_COUNT } from './common'
import { seedCommerceDatabase } from './commerce'
import { seedRecruitingDatabase } from './recruiting'
import { seedSupportDatabase } from './support'

type DemoDatabaseDefinition = {
  name: string
  file: string
  purpose: string
  seed: (file: string) => Record<string, number>
  sampleQuestions: string[]
}

export type DemoDatabaseInfo = Omit<DemoDatabaseDefinition, 'seed'> & {
  /** Row count per table after the seed. */
  tables: Record<string, number>
}

export type DemoDatabaseManifest = {
  generatedAt: string
  userCountPerDatabase: number
  databases: DemoDatabaseInfo[]
}

const DEFINITIONS: DemoDatabaseDefinition[] = [
  {
    name: 'Recruiting',
    file: 'recruiting.db',
    purpose:
      'Job board and applicant tracking: candidates, companies, open roles, applications and skills.',
    seed: seedRecruitingDatabase,
    sampleQuestions: [
      'Which skills appear most often in senior engineering applications?',
      'How many open roles are remote, hybrid or onsite per company?',
      'What share of applications reach the interview stage?',
    ],
  },
  {
    name: 'Commerce',
    file: 'commerce.db',
    purpose:
      'Online store: customers, catalog, orders, order lines and product reviews.',
    seed: seedCommerceDatabase,
    sampleQuestions: [
      'Which product categories drive the most revenue this quarter?',
      'What is the repeat-purchase rate by customer segment?',
      'Which products have the lowest average review score?',
    ],
  },
  {
    name: 'Support',
    file: 'support.db',
    purpose:
      'Customer support helpdesk: users, agents, tickets, priorities and message threads.',
    seed: seedSupportDatabase,
    sampleQuestions: [
      'What is the median first-response time by priority?',
      'Which ticket categories produce the lowest satisfaction?',
      'How many tickets are still open per support team?',
    ],
  },
]

/**
 * Builds all three demo databases and a manifest that tells the agent what is
 * inside them. Each database is replaced, so the seed is safe to run again and
 * always produces the same 1000 users per file.
 */
export function seedDemoDatabases(directory: string): DemoDatabaseManifest {
  mkdirSync(directory, { recursive: true })

  const databases: DemoDatabaseInfo[] = DEFINITIONS.map((definition) => {
    const { seed, ...info } = definition
    const tables = seed(join(directory, definition.file))
    return { ...info, tables }
  })

  const manifest: DemoDatabaseManifest = {
    generatedAt: new Date().toISOString(),
    userCountPerDatabase: USER_COUNT,
    databases,
  }

  writeFileSync(
    join(directory, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  )

  return manifest
}
