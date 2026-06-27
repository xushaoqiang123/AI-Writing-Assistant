import 'dotenv/config'
import { loadEnv } from './config/env.js'
import { buildApp } from './app.js'
import { seedTemplates } from './lib/seed-templates.js'

async function main() {
  const env = loadEnv()

  // 初始化模板数据
  await seedTemplates()

  const app = await buildApp(env)

  try {
    await app.listen({ port: env.PORT, host: env.HOST })
    app.log.info(`🚀 Server running at http://localhost:${env.PORT}`)
    app.log.info(`📋 Health check: http://localhost:${env.PORT}/api/health`)
  } catch (err) {
    app.log.error(err)
    process.exit(1)
  }
}

main()
