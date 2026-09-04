import { serve } from '@hono/node-server'
import { app } from './app'
import { ensureDemoAccount } from './auth'
import { config } from './config'

await ensureDemoAccount()

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.info(`Mira API listening on http://localhost:${info.port}`)
})
