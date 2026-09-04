import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { betterAuth } from 'better-auth'
import { anonymous } from 'better-auth/plugins'
import { config, socialProviders } from './config'

const databaseFile = resolve(process.cwd(), config.databasePath)
mkdirSync(dirname(databaseFile), { recursive: true })

const db = new Database(databaseFile)
db.pragma('journal_mode = WAL')

export const auth = betterAuth({
  appName: 'Mira',
  baseURL: config.baseURL,
  secret: config.secret,
  database: db,
  trustedOrigins: [config.baseURL, ...config.appOrigins],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  socialProviders: {
    ...(socialProviders.google
      ? {
          google: {
            clientId: config.google.clientId!,
            clientSecret: config.google.clientSecret!,
          },
        }
      : {}),
    ...(socialProviders.github
      ? {
          github: {
            clientId: config.github.clientId!,
            clientSecret: config.github.clientSecret!,
          },
        }
      : {}),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
    },
  },
  plugins: [
    anonymous({
      // Demo users get a real, throwaway identity so later they can be linked
      // to a full account instead of losing their conversation history.
      emailDomainName: 'demo.mira.invalid',
      generateName: () => 'Demo explorer',
      onLinkAccount: async ({ anonymousUser, newUser }) => {
        // TODO: move demo conversations from anonymousUser.id to newUser.id.
        console.info(
          `[auth] demo user ${anonymousUser.user.id} linked to ${newUser.user.id}`,
        )
      },
    }),
  ],
})

export type Session = typeof auth.$Infer.Session

/**
 * Makes sure the shared demo account exists. Its credentials are public on
 * purpose: the login page fills them in for visitors who just want to look
 * around, and the account works like a normal email/password login.
 */
export async function ensureDemoAccount() {
  if (!config.demoAccess) return

  try {
    await auth.api.signUpEmail({
      body: {
        email: config.demo.email,
        password: config.demo.password,
        name: config.demo.name,
      },
    })
    console.info(`[auth] demo account created: ${config.demo.email}`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/already exists/i.test(message)) return
    console.error('[auth] could not create the demo account', error)
  }
}
