import { createMiddleware } from 'hono/factory'
import { HTTPException } from 'hono/http-exception'
import { auth, type Session } from '../auth'

export type AppEnv = {
  Variables: {
    session: Session | null
  }
}

/** Resolves the Better Auth session (if any) and puts it on the context. */
export const sessionMiddleware = createMiddleware<AppEnv>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })
  c.set('session', session)
  await next()
})

/** Use after `sessionMiddleware` on routes that require a signed-in user. */
export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  const session = c.get('session')
  if (!session) {
    throw new HTTPException(401, { message: 'Sign in to continue.' })
  }
  await next()
})
