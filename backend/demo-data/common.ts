import { mkdirSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

/** Every demo database gets exactly this many people in its `users` table. */
export const USER_COUNT = 1000

const DAY_MS = 24 * 60 * 60 * 1000
/** One clock for the whole seed, so row timestamps stay comparable. */
const NOW = Date.now()

export type DemoDatabase = Database.Database

/**
 * Small deterministic PRNG (mulberry32). A fixed seed means every run produces
 * the same names, statuses and amounts, which keeps demo answers repeatable.
 */
export function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}

export function randomInt(
  rng: () => number,
  min: number,
  max: number,
): number {
  return min + Math.floor(rng() * (max - min + 1))
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[randomInt(rng, 0, items.length - 1)]
}

/** Picks from `[value, weight]` pairs; larger weights are more likely. */
export function weighted<T>(
  rng: () => number,
  items: readonly (readonly [T, number])[],
): T {
  const total = items.reduce((sum, [, weight]) => sum + weight, 0)
  let roll = rng() * total
  for (const [value, weight] of items) {
    roll -= weight
    if (roll <= 0) return value
  }
  return items[items.length - 1][0]
}

export function dateDaysAgo(days: number): string {
  return new Date(NOW - days * DAY_MS).toISOString().slice(0, 10)
}

export function timestampDaysAgo(days: number, minutes = 0): string {
  return new Date(NOW - days * DAY_MS - minutes * 60_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
}

/** A timestamp between `minDaysAgo` and `maxDaysAgo`, at a random time of day. */
export function randomPastTimestamp(
  rng: () => number,
  minDaysAgo: number,
  maxDaysAgo: number,
): string {
  return timestampDaysAgo(
    randomInt(rng, minDaysAgo, maxDaysAgo),
    randomInt(rng, 0, 1_439),
  )
}

/** Adds minutes to an ISO timestamp, keeping the `YYYY-MM-DDTHH:MM:SSZ` shape. */
export function addMinutes(timestamp: string, minutes: number): string {
  return new Date(Date.parse(timestamp) + minutes * 60_000)
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z')
}

/** Keeps generated follow-ups from landing in the future. */
export function clampTimestamp(timestamp: string): string {
  return Date.parse(timestamp) > NOW
    ? new Date(NOW).toISOString().replace(/\.\d{3}Z$/, 'Z')
    : timestamp
}

const FIRST_NAMES = [
  'Ada',
  'Alex',
  'Amara',
  'Ana',
  'Andre',
  'Arjun',
  'Beatriz',
  'Caleb',
  'Camila',
  'Chen',
  'Clara',
  'Daniel',
  'Daria',
  'Diego',
  'Elena',
  'Emeka',
  'Emma',
  'Farah',
  'Felix',
  'Gabriel',
  'Grace',
  'Hana',
  'Hugo',
  'Ibrahim',
  'Ines',
  'Iris',
  'Jonas',
  'Julia',
  'Kai',
  'Karim',
  'Laila',
  'Leo',
  'Lina',
  'Lucas',
  'Maya',
  'Mila',
  'Nadia',
  'Noah',
  'Nora',
  'Omar',
  'Oscar',
  'Priya',
  'Rafael',
  'Ravi',
  'Rosa',
  'Sara',
  'Sofia',
  'Tariq',
  'Theo',
  'Yuki',
] as const

const LAST_NAMES = [
  'Abara',
  'Almeida',
  'Anders',
  'Bauer',
  'Bello',
  'Costa',
  'Dubois',
  'Duran',
  'Eriksen',
  'Fischer',
  'Garcia',
  'Haddad',
  'Hansen',
  'Ivanova',
  'Jensen',
  'Kapoor',
  'Keller',
  'Kim',
  'Kowalski',
  'Laurent',
  'Lopez',
  'Mensah',
  'Meyer',
  'Moreau',
  'Nakamura',
  'Novak',
  'Okafor',
  'Olsen',
  'Park',
  'Petrova',
  'Rahman',
  'Reyes',
  'Rossi',
  'Sato',
  'Schmidt',
  'Silva',
  'Singh',
  'Sokolov',
  'Tanaka',
  'Torres',
  'Vargas',
  'Weber',
  'Yilmaz',
  'Zhang',
] as const

export const LOCATIONS = [
  { city: 'Amsterdam', country: 'Netherlands' },
  { city: 'Austin', country: 'United States' },
  { city: 'Barcelona', country: 'Spain' },
  { city: 'Berlin', country: 'Germany' },
  { city: 'Boston', country: 'United States' },
  { city: 'Cape Town', country: 'South Africa' },
  { city: 'Chicago', country: 'United States' },
  { city: 'Dublin', country: 'Ireland' },
  { city: 'Lisbon', country: 'Portugal' },
  { city: 'London', country: 'United Kingdom' },
  { city: 'Madrid', country: 'Spain' },
  { city: 'Melbourne', country: 'Australia' },
  { city: 'Mexico City', country: 'Mexico' },
  { city: 'Milan', country: 'Italy' },
  { city: 'Munich', country: 'Germany' },
  { city: 'New York', country: 'United States' },
  { city: 'Paris', country: 'France' },
  { city: 'Sao Paulo', country: 'Brazil' },
  { city: 'Singapore', country: 'Singapore' },
  { city: 'Stockholm', country: 'Sweden' },
  { city: 'Sydney', country: 'Australia' },
  { city: 'Tokyo', country: 'Japan' },
  { city: 'Toronto', country: 'Canada' },
  { city: 'Warsaw', country: 'Poland' },
] as const

export function randomPerson(rng: () => number): {
  firstName: string
  lastName: string
  fullName: string
} {
  const firstName = pick(rng, FIRST_NAMES)
  const lastName = pick(rng, LAST_NAMES)
  return { firstName, lastName, fullName: `${firstName} ${lastName}` }
}

/** Reserved-domain addresses, unique inside one database. */
export function uniqueEmail(
  firstName: string,
  lastName: string,
  used: Set<string>,
): string {
  const base = `${firstName}.${lastName}`.toLowerCase()
  let candidate = `${base}@example.com`
  let suffix = 2
  while (used.has(candidate)) {
    candidate = `${base}${suffix}@example.com`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

const COMPANY_PREFIXES = [
  'Bright',
  'Clear',
  'Cloud',
  'Copper',
  'Ever',
  'Fable',
  'Field',
  'Green',
  'Harbor',
  'Lumen',
  'North',
  'Open',
  'Pine',
  'River',
  'Silver',
  'Stone',
  'Summit',
  'True',
  'Vertex',
  'Wide',
] as const

const COMPANY_SUFFIXES = [
  'Analytics',
  'Collective',
  'Digital',
  'Dynamics',
  'Foundry',
  'Labs',
  'Logistics',
  'Media',
  'Networks',
  'Partners',
  'Robotics',
  'Software',
  'Studio',
  'Systems',
  'Works',
] as const

export function uniqueCompanyName(
  rng: () => number,
  used: Set<string>,
): string {
  for (;;) {
    const name = `${pick(rng, COMPANY_PREFIXES)} ${pick(rng, COMPANY_SUFFIXES)}`
    if (used.has(name)) continue
    used.add(name)
    return name
  }
}

/**
 * Creates an empty demo database at `file`, replacing any previous copy and
 * its SQLite sidecar files. DELETE journal mode keeps each database a single
 * portable file for the agent to open read-only.
 */
export function openFreshDatabase(file: string): DemoDatabase {
  mkdirSync(dirname(file), { recursive: true })
  for (const path of [file, `${file}-wal`, `${file}-shm`, `${file}-journal`]) {
    rmSync(path, { force: true })
  }
  const db = new Database(file)
  db.pragma('journal_mode = DELETE')
  db.pragma('foreign_keys = ON')
  return db
}

/** Row count per user table, written into the manifest the agent reads. */
export function tableCounts(db: DemoDatabase): Record<string, number> {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    )
    .all() as Array<{ name: string }>

  const counts: Record<string, number> = {}
  for (const { name } of tables) {
    const row = db
      .prepare(`SELECT COUNT(*) AS count FROM "${name}"`)
      .get() as { count: number }
    counts[name] = row.count
  }
  return counts
}

export function closeDatabase(db: DemoDatabase): void {
  db.close()
}
