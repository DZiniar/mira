import 'dotenv/config'

const port = Number(process.env.PORT ?? 3000)
const appOrigins = (process.env.APP_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

const demoAccess = process.env.DEMO_ACCESS !== 'false'

export const config = {
  port,
  appOrigins,
  baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${port}`,
  secret:
    process.env.BETTER_AUTH_SECRET ??
    (process.env.NODE_ENV === 'production'
      ? undefined
      : 'mira-dev-secret-do-not-use-in-production'),
  databasePath: process.env.AUTH_DB_PATH ?? './data/auth.db',
  demoAccess,
  // A regular email/password account with public credentials: the login page
  // fills these in, so a visitor can sign in and out like any other user.
  demo: {
    email: process.env.DEMO_EMAIL ?? 'demo@mira.dev',
    password: process.env.DEMO_PASSWORD ?? 'mira-demo-2026',
    name: 'Demo explorer',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  },
  github: {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  },
} as const

if (process.env.NODE_ENV === 'production' && !config.secret) {
  throw new Error('BETTER_AUTH_SECRET is required in production')
}

export const socialProviders = {
  google: Boolean(config.google.clientId && config.google.clientSecret),
  github: Boolean(config.github.clientId && config.github.clientSecret),
}
