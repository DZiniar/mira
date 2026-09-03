import 'dotenv/config'

const port = Number(process.env.PORT ?? 3000)
const appOrigins = (process.env.APP_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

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
