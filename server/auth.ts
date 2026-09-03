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
