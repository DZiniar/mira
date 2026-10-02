import {
  addMinutes,
  clampTimestamp,
  closeDatabase,
  pick,
  randomInt,
  timestampDaysAgo,
  LOCATIONS,
  USER_COUNT,
  createRng,
  dateDaysAgo,
  openFreshDatabase,
  randomPerson,
  tableCounts,
  uniqueCompanyName,
  uniqueEmail,
  weighted,
} from './common'

const SCHEMA = `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    company TEXT NOT NULL,
    plan TEXT NOT NULL
      CHECK (plan IN ('free', 'starter', 'pro', 'enterprise')),
    country TEXT NOT NULL,
    city TEXT NOT NULL,
    created_at TEXT NOT NULL,
    is_active INTEGER NOT NULL CHECK (is_active IN (0, 1))
  );

  CREATE INDEX users_plan ON users (plan);

  CREATE TABLE agents (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    team TEXT NOT NULL,
    shift TEXT NOT NULL CHECK (shift IN ('morning', 'evening', 'night'))
  );

  CREATE TABLE tickets (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    agent_id INTEGER NOT NULL REFERENCES agents (id),
    subject TEXT NOT NULL,
    category TEXT NOT NULL
      CHECK (category IN ('billing', 'bug', 'feature', 'account', 'integration', 'other')),
    priority TEXT NOT NULL
      CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status TEXT NOT NULL
      CHECK (status IN ('open', 'pending', 'resolved', 'closed')),
    created_at TEXT NOT NULL,
    first_response_minutes INTEGER NOT NULL,
    resolved_at TEXT,
    satisfaction INTEGER CHECK (satisfaction BETWEEN 1 AND 5)
  );

  CREATE INDEX tickets_user ON tickets (user_id);
  CREATE INDEX tickets_status ON tickets (status);
  CREATE INDEX tickets_created ON tickets (created_at);

  CREATE TABLE messages (
    id INTEGER PRIMARY KEY,
    ticket_id INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    author_role TEXT NOT NULL CHECK (author_role IN ('user', 'agent')),
    author_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX messages_ticket_created ON messages (ticket_id, created_at);
`

const CATEGORIES = [
  'billing',
  'bug',
  'feature',
  'account',
  'integration',
  'other',
] as const

const SUBJECTS: Record<(typeof CATEGORIES)[number], string[]> = {
  billing: [
    'Charged twice for the same invoice',
    'Need an updated invoice for finance',
    'Plan change did not apply to this month',
    'Refund request for a cancelled seat',
    'Card payment keeps failing',
  ],
  bug: [
    'CSV export returns an empty file',
    'Dashboard charts stopped updating',
    'Invite email never arrives',
    'Search ignores filters after refresh',
    'Mobile layout overlaps on small screens',
    'Notifications are duplicated',
  ],
  feature: [
    'Bulk edit for saved views',
    'Add a Slack digest option',
    'Export reports to Google Sheets',
    'Custom fields on the project page',
    'Scheduled report delivery',
  ],
  account: [
    'Cannot reset my password',
    'Two-factor code is rejected',
    'Remove a former teammate',
    'Change the workspace owner',
    'Merge two duplicate accounts',
  ],
  integration: [
    'Webhook signature check fails',
    'Salesforce sync skips new records',
    'Connect a second Google Drive',
    'API returns 429 on bulk import',
    'SSO login loops back to sign-in',
  ],
  other: [
    'Question about data retention',
    'Need a security questionnaire',
    'Where can I download my data?',
    'Request a product demo',
    'Update our billing address',
  ],
}

const USER_MESSAGES: Record<(typeof CATEGORIES)[number], string[]> = {
  billing: [
    'I see two charges on our card for the same billing period. Could you check what happened?',
    'Our finance team needs an invoice with the new company name and VAT number.',
    'We downgraded last month, but the invoice still shows the old plan.',
  ],
  bug: [
    'When I export the table to CSV, the file downloads but has no rows in it.',
    'Since yesterday the analytics cards stay on the loading state. A refresh does not help.',
    'New teammates never receive the invite email, including the resend option.',
  ],
  feature: [
    'We would like to select several records and change their owner in one action.',
    'A daily summary in Slack would save us from checking the dashboard every morning.',
    'Please add a scheduled export to Google Sheets for the weekly report.',
  ],
  account: [
    'The password reset link says it expired, even when I open it immediately.',
    'Our authenticator codes are rejected after changing phones.',
    'I need to remove access for a teammate who left the company last week.',
  ],
  integration: [
    'Our webhook endpoint started returning signature errors after we rotated the secret.',
    'The Salesforce sync runs, but records created in the last hour are missing.',
    'The API works for single requests but returns 429 during our nightly import.',
  ],
  other: [
    'How long do you keep deleted workspaces before permanent removal?',
    'Could you send the latest security questionnaire for our procurement review?',
    'We are evaluating the product and would like a short walkthrough for our team.',
  ],
}

const AGENT_MESSAGES = [
  'Thanks for the details. I can reproduce this on my side and I am checking the logs now.',
  'I have escalated this to the team that owns the integration. We will update you here today.',
  'Could you share one affected record ID and the time it happened? That will help us trace it.',
  'I have applied a fix to your workspace. Please reload and let me know if it looks right.',
  'This is a billing setting on our side. I have corrected it and the next invoice will reflect it.',
  'I have added your request to the roadmap board and linked the existing report.',
  'The issue was caused by a cached session. I cleared it and confirmed the login works.',
  'I am sorry for the trouble. I have issued the credit and emailed the confirmation to you.',
  'We have a workaround while the fix ships: use the filter from the saved view instead of the URL.',
  'I am closing this ticket now. Reply any time and it will reopen with the full history.',
]

const USER_FOLLOW_UPS = [
  'Thanks, I can confirm the first part is working now.',
  'I tried that, but the same error appears after a hard refresh.',
  'Here is the record ID: rec_82419. It happened around 10:20 UTC.',
  'That solved it. Please keep the ticket open until tomorrow just in case.',
  'One more thing: does this also apply to the other workspace we own?',
]

const PRIORITY = [
  ['low', 18],
  ['normal', 46],
  ['high', 27],
  ['urgent', 9],
] as const

function responseMinutes(rng: () => number, priority: string): number {
  switch (priority) {
    case 'urgent':
      return randomInt(rng, 2, 30)
    case 'high':
      return randomInt(rng, 5, 120)
    case 'low':
      return randomInt(rng, 30, 1_440)
    default:
      return randomInt(rng, 15, 480)
  }
}

type Status = 'open' | 'pending' | 'resolved' | 'closed'

function ticketStatus(rng: () => number, daysAgo: number): Status {
  if (daysAgo < 2) {
    return weighted(rng, [
      ['open', 70],
      ['pending', 30],
    ])
  }
  if (daysAgo < 7) {
    return weighted(rng, [
      ['open', 25],
      ['pending', 45],
      ['resolved', 27],
      ['closed', 3],
    ])
  }
  if (daysAgo < 30) {
    return weighted(rng, [
      ['pending', 35],
      ['resolved', 45],
      ['closed', 20],
    ])
  }
  return weighted(rng, [
    ['resolved', 45],
    ['closed', 55],
  ])
}

/** Demo helpdesk: customers, support agents, tickets and the conversation. */
export function seedSupportDatabase(file: string): Record<string, number> {
  const db = openFreshDatabase(file)
  db.exec(SCHEMA)

  const rng = createRng(41_003)
  const emails = new Set<string>()
  const companyNames = new Set<string>()
  const companies = Array.from({ length: 60 }, () =>
    uniqueCompanyName(rng, companyNames),
  )

  const insertUser = db.prepare(
    `INSERT INTO users
      (email, full_name, company, plan, country, city, created_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertAgent = db.prepare(
    'INSERT INTO agents (email, full_name, team, shift) VALUES (?, ?, ?, ?)',
  )
  const insertTicket = db.prepare(
    `INSERT INTO tickets
      (user_id, agent_id, subject, category, priority, status, created_at,
       first_response_minutes, resolved_at, satisfaction)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertMessage = db.prepare(
    `INSERT INTO messages (ticket_id, author_role, author_id, body, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
  const updateResolution = db.prepare(
    'UPDATE tickets SET resolved_at = ? WHERE id = ?',
  )

  const seed = db.transaction(() => {
    const accountDays: number[] = []
    for (let index = 0; index < USER_COUNT; index += 1) {
      const person = randomPerson(rng)
      const location = pick(rng, LOCATIONS)
      const createdDaysAgo = randomInt(rng, 0, 730)
      accountDays.push(createdDaysAgo)
      insertUser.run(
        uniqueEmail(person.firstName, person.lastName, emails),
        person.fullName,
        pick(rng, companies),
        weighted(rng, [
          ['free', 44],
          ['starter', 25],
          ['pro', 21],
          ['enterprise', 10],
        ]),
        location.country,
        location.city,
        dateDaysAgo(createdDaysAgo),
        rng() < 0.88 ? 1 : 0,
      )
    }

    const agentIds: number[] = []
    const teams = ['Tier 1', 'Tier 2', 'Billing', 'Technical', 'Onboarding']
    for (let index = 0; index < 14; index += 1) {
      const person = randomPerson(rng)
      agentIds.push(
        Number(
          insertAgent.run(
            uniqueEmail(person.firstName, person.lastName, emails),
            person.fullName,
            pick(rng, teams),
            pick(rng, ['morning', 'evening', 'night']),
          ).lastInsertRowid,
        ),
      )
    }

    for (let userId = 1; userId <= USER_COUNT; userId += 1) {
      const ticketCount = weighted(rng, [
        [0, 13],
        [1, 26],
        [2, 25],
        [3, 18],
        [4, 10],
        [5, 5],
        [6, 3],
      ])

      for (let ticketIndex = 0; ticketIndex < ticketCount; ticketIndex += 1) {
        const category = pick(rng, CATEGORIES)
        const priority = weighted(rng, PRIORITY)
        const accountDaysAgo = accountDays[userId - 1]
        const daysAgo = randomInt(rng, 0, Math.min(180, accountDaysAgo))
        const status = ticketStatus(rng, daysAgo)
        const firstResponse = responseMinutes(rng, priority)
        const createdAt = timestampDaysAgo(
          daysAgo,
          daysAgo === accountDaysAgo ? 0 : randomInt(rng, 0, 1_439),
        )
        const agentId = pick(rng, agentIds)
        const closed = status === 'resolved' || status === 'closed'
        const satisfaction = closed
          ? weighted(rng, [
              [5, 50],
              [4, 28],
              [3, 12],
              [2, 6],
              [1, 4],
            ])
          : null

        const ticketId = Number(
          insertTicket.run(
            userId,
            agentId,
            pick(rng, SUBJECTS[category]),
            category,
            priority,
            status,
            createdAt,
            firstResponse,
            null,
            satisfaction,
          ).lastInsertRowid,
        )

        const messageCount = randomInt(rng, 1, 5)
        let offset = 0
        let lastMessageAt = createdAt
        for (let messageIndex = 0; messageIndex < messageCount; messageIndex += 1) {
          const fromUser = messageIndex % 2 === 0
          if (messageIndex === 0) {
            insertMessage.run(
              ticketId,
              'user',
              userId,
              pick(rng, USER_MESSAGES[category]),
              createdAt,
            )
            offset += firstResponse
            continue
          }
          if (messageIndex > 1) {
            offset += randomInt(rng, 30, 1_200)
          }
          lastMessageAt = clampTimestamp(addMinutes(createdAt, offset))
          insertMessage.run(
            ticketId,
            fromUser ? 'user' : 'agent',
            fromUser ? userId : agentId,
            fromUser ? pick(rng, USER_FOLLOW_UPS) : pick(rng, AGENT_MESSAGES),
            lastMessageAt,
          )
        }

        if (closed) {
          // Resolution comes after the last reply, so threads read in order.
          updateResolution.run(
            clampTimestamp(
              addMinutes(lastMessageAt, randomInt(rng, 30, 1_440)),
            ),
            ticketId,
          )
        }
      }
    }
  })

  seed()
  const counts = tableCounts(db)
  closeDatabase(db)
  return counts
}
