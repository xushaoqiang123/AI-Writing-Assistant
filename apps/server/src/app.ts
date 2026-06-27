import Fastify from 'fastify'
import cors from '@fastify/cors'
import type { Env } from './config/env.js'
import { authPlugin } from './plugins/auth.js'
import { healthRoutes } from './routes/health.js'
import { registerRoutes } from './routes/auth/register.js'
import { loginRoutes } from './routes/auth/login.js'
import { refreshRoutes } from './routes/auth/refresh.js'
import { meRoutes } from './routes/auth/me.js'
import { wechatRoutes } from './routes/auth/wechat.js'
import { documentListRoutes } from './routes/documents/list.js'
import { documentCreateRoutes } from './routes/documents/create.js'
import { documentGetRoutes } from './routes/documents/get.js'
import { documentUpdateRoutes, documentDeleteRoutes } from './routes/documents/update.js'
import { aiInlineRoutes } from './routes/ai/inline.js'
import { aiChatRoutes } from './routes/ai/chat.js'
import { templateRoutes } from './routes/templates/index.js'
import { userSettingsRoutes } from './routes/user/settings.js'

export async function buildApp(env: Env) {
  const app = Fastify({
    logger: {
      transport: env.NODE_ENV === 'development'
        ? { target: 'pino-pretty', options: { colorize: true } }
        : undefined,
    },
  })

  // CORS
  await app.register(cors, {
    origin: env.CORS_ORIGINS.split(',').map(s => s.trim()),
    credentials: true,
  })

  // JWT Auth plugin
  await authPlugin(app, env)

  // Routes
  await healthRoutes(app)
  await registerRoutes(app)
  await loginRoutes(app)
  await refreshRoutes(app)
  await meRoutes(app)
  await wechatRoutes(app)
  await documentListRoutes(app)
  await documentCreateRoutes(app)
  await documentGetRoutes(app)
  await documentUpdateRoutes(app)
  await documentDeleteRoutes(app)
  await aiInlineRoutes(app)
  await aiChatRoutes(app)
  await templateRoutes(app)
  await userSettingsRoutes(app)

  return app
}
