import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { auth, isAdmin } from './auth'
import { agentServiceEnabled } from './agent'
import { getSharedChatThread } from './chat-store'
import { config, socialProviders } from './config'
import {
  requireSession,
  sessionMiddleware,
  type AppEnv,
} from './middleware/session'
import { agentRoutes } from './routes/agents'
import { chatRoutes } from './routes/chat'
import { projectRoutes } from './routes/projects'
import { usageRoutes } from './routes/usage'

export const app = new Hono<AppEnv>()

app.use(
  '/api/*',
  cors({
    origin: config.appOrigins,
    credentials: true,
  }),
)

app.get('/api/health', (c) => c.json({ ok: true }))

/** Public runtime config the frontend uses to show only enabled sign-in options. */
app.get('/api/config', (c) =>
  c.json({
    socialProviders: (Object.keys(socialProviders) as Array<
      keyof typeof socialProviders
    >).filter((provider) => socialProviders[provider]),
    demoAccess: config.demoAccess,
    // Public by design: the login page fills the demo credentials into the form.
    demo: config.demoAccess
      ? { email: config.demo.email, password: config.demo.password }
      : null,
    // The Settings page only offers live replies when the service is wired up.
    agentServiceEnabled,
  }),
)

// Better Auth owns the whole /api/auth/* subtree (sign-in, callbacks, session).
app.all('/api/auth/*', (c) => auth.handler(c.req.raw))

app.get('/api/me', sessionMiddleware, (c) => {
  const session = c.get('session')
  if (!session) {
    throw new HTTPException(401, { message: 'Not signed in.' })
  }
  return c.json({ ...session, isAdmin: isAdmin(session) })
})

// Public read-only conversation behind a share token; no session required.
app.get('/api/shared/:token', (c) => {
  const thread = getSharedChatThread(c.req.param('token'))
  if (!thread) {
    return c.json({ error: 'Conversation not found.' }, 404)
  }
  return c.json(thread)
})

app.use('/api/chat/*', sessionMiddleware, requireSession)
app.route('/api/chat', chatRoutes)

app.use('/api/usage/*', sessionMiddleware, requireSession)
app.route('/api/usage', usageRoutes)

app.use('/api/projects/*', sessionMiddleware, requireSession)
app.route('/api/projects', projectRoutes)

app.use('/api/agents/*', sessionMiddleware, requireSession)
app.route('/api/agents', agentRoutes)

app.notFound((c) => c.json({ error: 'Not found' }, 404))

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.json({ error: error.message }, error.status)
  }
  console.error(error)
  return c.json({ error: 'Internal server error' }, 500)
})

export type AppType = typeof app
