import {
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
    headline TEXT NOT NULL,
    country TEXT NOT NULL,
    city TEXT NOT NULL,
    years_experience INTEGER NOT NULL,
    seniority TEXT NOT NULL
      CHECK (seniority IN ('junior', 'mid', 'senior', 'lead')),
    primary_skill TEXT NOT NULL,
    desired_salary INTEGER NOT NULL,
    open_to_work INTEGER NOT NULL CHECK (open_to_work IN (0, 1)),
    joined_at TEXT NOT NULL
  );

  CREATE INDEX users_skill ON users (primary_skill);
  CREATE INDEX users_seniority ON users (seniority);

  CREATE TABLE companies (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    industry TEXT NOT NULL,
    size TEXT NOT NULL,
    city TEXT NOT NULL,
    founded_year INTEGER NOT NULL
  );

  CREATE TABLE jobs (
    id INTEGER PRIMARY KEY,
    company_id INTEGER NOT NULL REFERENCES companies (id),
    title TEXT NOT NULL,
    department TEXT NOT NULL,
    seniority TEXT NOT NULL
      CHECK (seniority IN ('junior', 'mid', 'senior', 'lead')),
    location TEXT NOT NULL,
    work_mode TEXT NOT NULL CHECK (work_mode IN ('remote', 'hybrid', 'onsite')),
    employment_type TEXT NOT NULL
      CHECK (employment_type IN ('full_time', 'part_time', 'contract')),
    salary_min INTEGER NOT NULL,
    salary_max INTEGER NOT NULL,
    posted_at TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('open', 'closed'))
  );

  CREATE INDEX jobs_company ON jobs (company_id);
  CREATE INDEX jobs_posted ON jobs (posted_at);

  CREATE TABLE applications (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    job_id INTEGER NOT NULL REFERENCES jobs (id),
    stage TEXT NOT NULL
      CHECK (stage IN ('applied', 'screening', 'interview', 'offer', 'hired', 'rejected')),
    applied_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, job_id)
  );

  CREATE INDEX applications_user ON applications (user_id);
  CREATE INDEX applications_job ON applications (job_id);
  CREATE INDEX applications_stage ON applications (stage);

  CREATE TABLE skills (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    skill TEXT NOT NULL,
    level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
    UNIQUE (user_id, skill)
  );

  CREATE INDEX skills_skill ON skills (skill);
`

const SKILLS = [
  'TypeScript',
  'React',
  'Python',
  'Go',
  'Rust',
  'Node.js',
  'SQL',
  'PostgreSQL',
  'Kubernetes',
  'Docker',
  'AWS',
  'Terraform',
  'Figma',
  'Product design',
  'Data analysis',
  'Machine learning',
  'GraphQL',
  'Kotlin',
  'Swift',
  'C#',
] as const

const EXTRA_SKILLS = [
  'GraphQL',
  'Redis',
  'Kafka',
  'Elasticsearch',
  'dbt',
  'Airflow',
  'Prometheus',
  'GitLab CI',
  'Playwright',
  'Next.js',
  'Vue',
  'Django',
  'FastAPI',
  'Spring Boot',
  'Figma',
  'Amplitude',
  'Mixpanel',
  'Looker',
  'Pandas',
  'PyTorch',
] as const

const DEPARTMENTS = [
  'Engineering',
  'Data',
  'Product',
  'Design',
  'Marketing',
  'Sales',
  'Operations',
  'Customer Success',
] as const

const INDUSTRIES = [
  'Fintech',
  'Healthtech',
  'E-commerce',
  'Developer tools',
  'Logistics',
  'Education',
  'Media',
  'Climate',
  'Security',
  'Travel',
] as const

const TITLES: Record<(typeof DEPARTMENTS)[number], string[]> = {
  Engineering: [
    'Software Engineer',
    'Backend Engineer',
    'Frontend Engineer',
    'Platform Engineer',
    'Mobile Engineer',
    'Engineering Manager',
  ],
  Data: [
    'Data Analyst',
    'Data Engineer',
    'Analytics Engineer',
    'Machine Learning Engineer',
    'Data Scientist',
  ],
  Product: ['Product Manager', 'Technical Product Manager', 'Product Lead'],
  Design: ['Product Designer', 'UX Researcher', 'Design Systems Lead'],
  Marketing: [
    'Content Marketer',
    'Growth Marketer',
    'Product Marketing Manager',
    'SEO Specialist',
  ],
  Sales: [
    'Account Executive',
    'Sales Development Representative',
    'Solutions Engineer',
    'Sales Manager',
  ],
  Operations: [
    'Operations Specialist',
    'Business Operations Manager',
    'Recruiter',
    'People Partner',
  ],
  'Customer Success': [
    'Customer Success Manager',
    'Support Engineer',
    'Onboarding Specialist',
  ],
}

const HEADLINES: Record<string, string[]> = {
  junior: [
    'Junior {skill} developer building small products',
    'Early-career {skill} engineer, open to mentoring',
    'Junior analyst with a focus on {skill}',
  ],
  mid: [
    '{skill} developer with a product mindset',
    'Mid-level {skill} engineer shipping customer features',
    'Analyst working across {skill} and reporting',
  ],
  senior: [
    'Senior {skill} engineer, distributed systems',
    'Senior {skill} specialist with 8 years of delivery',
    'Senior product-minded {skill} developer',
  ],
  lead: [
    'Lead {skill} engineer and team mentor',
    'Staff-level {skill} engineer, platform strategy',
    'Engineering lead focused on {skill} and reliability',
  ],
}

type Seniority = 'junior' | 'mid' | 'senior' | 'lead'
type Stage =
  | 'applied'
  | 'screening'
  | 'interview'
  | 'offer'
  | 'hired'
  | 'rejected'

const SENIORITY_YEARS: Record<Seniority, [number, number]> = {
  junior: [0, 2],
  mid: [2, 5],
  senior: [5, 10],
  lead: [8, 15],
}

const SALARY_BASE: Record<Seniority, [number, number]> = {
  junior: [45_000, 70_000],
  mid: [70_000, 110_000],
  senior: [105_000, 160_000],
  lead: [140_000, 210_000],
}

function applicationStage(rng: () => number, daysAgo: number): Stage {
  if (daysAgo <= 3) {
    return weighted(rng, [
      ['applied', 75],
      ['screening', 25],
    ])
  }
  if (daysAgo <= 14) {
    return weighted(rng, [
      ['applied', 30],
      ['screening', 38],
      ['interview', 27],
      ['offer', 5],
    ])
  }
  if (daysAgo <= 30) {
    return weighted(rng, [
      ['screening', 18],
      ['interview', 34],
      ['offer', 9],
      ['hired', 4],
      ['rejected', 35],
    ])
  }
  return weighted(rng, [
    ['interview', 4],
    ['offer', 4],
    ['hired', 8],
    ['rejected', 84],
  ])
}

/** Demo job board: candidates, companies, openings, applications. */
export function seedRecruitingDatabase(file: string): Record<string, number> {
  const db = openFreshDatabase(file)
  db.exec(SCHEMA)

  const rng = createRng(41_002)
  const emails = new Set<string>()
  const companyNames = new Set<string>()

  const insertUser = db.prepare(
    `INSERT INTO users
      (email, full_name, headline, country, city, years_experience,
       seniority, primary_skill, desired_salary, open_to_work, joined_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertCompany = db.prepare(
    'INSERT INTO companies (name, industry, size, city, founded_year) VALUES (?, ?, ?, ?, ?)',
  )
  const insertJob = db.prepare(
    `INSERT INTO jobs
      (company_id, title, department, seniority, location, work_mode,
       employment_type, salary_min, salary_max, posted_at, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const insertApplication = db.prepare(
    `INSERT INTO applications (user_id, job_id, stage, applied_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
  const insertSkill = db.prepare(
    'INSERT INTO skills (user_id, skill, level) VALUES (?, ?, ?)',
  )

  const seed = db.transaction(() => {
    const joinedDays: number[] = []
    for (let index = 0; index < USER_COUNT; index += 1) {
      const person = randomPerson(rng)
      const location = pick(rng, LOCATIONS)
      const seniority = weighted<Seniority>(rng, [
        ['junior', 22],
        ['mid', 38],
        ['senior', 30],
        ['lead', 10],
      ])
      const skill = pick(rng, SKILLS)
      const [minYears, maxYears] = SENIORITY_YEARS[seniority]
      const [minSalary, maxSalary] = SALARY_BASE[seniority]
      const joinedDaysAgo = randomInt(rng, 0, 900)
      joinedDays.push(joinedDaysAgo)
      insertUser.run(
        uniqueEmail(person.firstName, person.lastName, emails),
        person.fullName,
        pick(rng, HEADLINES[seniority]).replace('{skill}', skill),
        location.country,
        location.city,
        randomInt(rng, minYears, maxYears),
        seniority,
        skill,
        randomInt(rng, minSalary, maxSalary),
        rng() < 0.8 ? 1 : 0,
        timestampDaysAgo(
          joinedDaysAgo,
          joinedDaysAgo === 0 ? 0 : randomInt(rng, 0, 1_439),
        ),
      )

      const userId = index + 1
      const candidateSkills = new Set<string>([skill])
      insertSkill.run(userId, skill, randomInt(rng, 3, 5))
      const extraCount = randomInt(rng, 2, 4)
      for (let extra = 0; extra < extraCount; extra += 1) {
        const extraSkill = pick(rng, EXTRA_SKILLS)
        if (candidateSkills.has(extraSkill)) continue
        candidateSkills.add(extraSkill)
        insertSkill.run(userId, extraSkill, randomInt(rng, 1, 5))
      }
    }

    const companyIds: number[] = []
    for (let index = 0; index < 32; index += 1) {
      const location = pick(rng, LOCATIONS)
      const companyId = Number(
        insertCompany.run(
          uniqueCompanyName(rng, companyNames),
          pick(rng, INDUSTRIES),
          weighted(rng, [
            ['1-10', 8],
            ['11-50', 20],
            ['51-200', 28],
            ['201-500', 20],
            ['501-1000', 14],
            ['1000+', 10],
          ]),
          location.city,
          randomInt(rng, 1985, 2023),
        ).lastInsertRowid,
      )
      companyIds.push(companyId)
    }

    const jobs: Array<{ id: number; postedDaysAgo: number }> = []
    for (let index = 0; index < 190; index += 1) {
      const companyId = pick(rng, companyIds)
      const department = pick(rng, DEPARTMENTS)
      const seniority = weighted<Seniority>(rng, [
        ['junior', 15],
        ['mid', 40],
        ['senior', 33],
        ['lead', 12],
      ])
      const location = pick(rng, LOCATIONS)
      const [minSalary, maxSalary] = SALARY_BASE[seniority]
      const postedDaysAgo = randomInt(rng, 0, 90)
      const salaryMin = randomInt(rng, minSalary, maxSalary - 10_000)
      const jobId = Number(
        insertJob.run(
          companyId,
          `${seniority === 'junior' ? 'Junior' : seniority === 'lead' ? 'Lead' : seniority === 'senior' ? 'Senior' : ''} ${pick(rng, TITLES[department])}`.trim(),
          department,
          seniority,
          `${location.city}, ${location.country}`,
          weighted(rng, [
            ['remote', 45],
            ['hybrid', 38],
            ['onsite', 17],
          ]),
          weighted(rng, [
            ['full_time', 90],
            ['contract', 7],
            ['part_time', 3],
          ]),
          salaryMin,
          salaryMin + randomInt(rng, 10_000, 45_000),
          dateDaysAgo(postedDaysAgo),
          rng() < 0.88 ? 'open' : 'closed',
        ).lastInsertRowid,
      )
      jobs.push({ id: jobId, postedDaysAgo })
    }

    for (let userId = 1; userId <= USER_COUNT; userId += 1) {
      const wanted = weighted(rng, [
        [1, 8],
        [2, 18],
        [3, 26],
        [4, 22],
        [5, 15],
        [6, 8],
        [7, 3],
      ])
      const applied = new Set<number>()
      let attempts = 0
      while (applied.size < wanted && attempts < wanted * 12) {
        attempts += 1
        const job = pick(rng, jobs)
        if (applied.has(job.id)) continue
        applied.add(job.id)
        const joinedDaysAgo = joinedDays[userId - 1]
        const daysAgo = randomInt(
          rng,
          0,
          Math.min(job.postedDaysAgo, joinedDaysAgo),
        )
        const stage = applicationStage(rng, daysAgo)
        // On the posting or signup day use the current clock, not a random
        // time of day, so the application stays after both events.
        const appliedAt = timestampDaysAgo(
          daysAgo,
          daysAgo === job.postedDaysAgo || daysAgo === joinedDaysAgo
            ? 0
            : randomInt(rng, 0, 1_439),
        )
        const updatedDaysAgo = Math.max(0, daysAgo - randomInt(rng, 0, 12))
        insertApplication.run(
          userId,
          job.id,
          stage,
          appliedAt,
          timestampDaysAgo(
            updatedDaysAgo,
            updatedDaysAgo === daysAgo ? 0 : randomInt(rng, 0, 1_439),
          ),
        )
      }
    }
  })

  seed()
  const counts = tableCounts(db)
  closeDatabase(db)
  return counts
}
