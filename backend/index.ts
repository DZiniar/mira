import { serve } from '@hono/node-server'
import { app } from './app'
import { ensureDemoAccount } from './auth'
import { initChatSchema } from './chat-store'
import { initProjectsSchema } from './project-store'
import { initUserAgentsSchema } from './user-agent-store'
import { config } from './config'

initChatSchema()
initProjectsSchema()
initUserAgentsSchema()
await ensureDemoAccount()

serve({ fetch: app.fetch, port: config.port }, (info) => {
  console.info(`Mira API listening on http://localhost:${info.port}`)
})
