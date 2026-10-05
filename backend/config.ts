import 'dotenv/config'

const port = Number(process.env.PORT ?? 3000)
const appOrigins = (process.env.APP_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

const demoAccess =
  process.env.DEMO_ACCESS != null
    ? process.env.DEMO_ACCESS.toLowerCase() === 'true'
    : // The public demo account is convenient locally and dangerous anywhere
      // else: it hands every visitor the same identity and budget.
      process.env.NODE_ENV !== 'production'
const demoEmail = process.env.DEMO_EMAIL ?? 'demo@mira.dev'

function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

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
  /** Legacy directory for originals saved before uploads became Markdown-only. */
  uploadDir: process.env.UPLOAD_DIR ?? './data/uploads',
  maxUploadBytes: Number(process.env.MAX_UPLOAD_MB ?? 25) * 1024 * 1024,
  /**
   * Python LangGraph service. When set, chat replies come from there; when
   * empty, the mock agent in `agent.ts` keeps the demo running.
   */
  agentServiceUrl:
    process.env.AGENT_SERVICE_URL?.trim().replace(/\/$/, '') || null,
  /**
   * Shared secret sent as `x-agent-token` to the Python service. Required
   * whenever that service is not reachable only over loopback.
   */
  agentServiceToken: process.env.AGENT_SERVICE_TOKEN?.trim() || null,
  /**
   * Caps on project documents sent to the Document Analyst: the total Markdown
   * characters and the number of files per run. Files beyond the budget are
   * left out and the agent is told the project was truncated.
   */
  knowledgeMaxChars: positiveNumber(
    process.env.AGENT_KNOWLEDGE_MAX_CHARS,
    120_000,
  ),
  knowledgeMaxFiles: positiveNumber(process.env.AGENT_KNOWLEDGE_MAX_FILES, 40),
  demoAccess,
  // A regular email/password account with public credentials: the login page
  // fills these in, so a visitor can sign in and out like any other user.
  demo: {
    email: demoEmail,
    password: process.env.DEMO_PASSWORD ?? 'mira-demo-2026',
    name: 'Demo explorer',
  },
  // The demo account is an admin by default so the admin menu can be shown
  // without extra setup. Set ADMIN_EMAILS to control this explicitly.
  adminEmails: (process.env.ADMIN_EMAILS ?? (demoAccess ? demoEmail : ''))
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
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
