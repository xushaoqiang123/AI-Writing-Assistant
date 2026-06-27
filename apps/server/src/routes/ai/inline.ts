import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { aiService } from '../../services/ai-service.js'

const inlineSchema = z.object({
  text: z.string().min(1).max(10000),
  action: z.enum(['polish', 'expand', 'shorten', 'correct']),
  tone: z.enum(['formal', 'casual', 'humorous', 'academic']).optional(),
  documentContext: z.string().max(5000).optional(),
})

export async function aiInlineRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/ai/inline',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const parsed = inlineSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid input',
            details: parsed.error.flatten().fieldErrors,
          },
        })
      }

      const { sub } = request.user as { sub: string }
      const { text, action, tone, documentContext } = parsed.data

      // 读取用户自己的 API Key 和模型偏好
      const user = await prisma.user.findUnique({
        where: { id: sub },
        select: { deepseekApiKey: true, preferredModel: true },
      })

      // ⚠️ reply.raw.writeHead() 不走 Fastify 的 hooks，CORS 头不会自动注入
      const corsOrigin =
        process.env.CORS_ORIGINS?.split(',')[0]?.trim() ?? 'http://localhost:3000'

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': corsOrigin,
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      })

      try {
        const stream = await aiService.executeInline({
          userId: sub,
          action,
          text,
          tone,
          documentContext,
          apiKey: user?.deepseekApiKey,
          model: user?.preferredModel,
        })

        for await (const chunk of stream) {
          reply.raw.write(`data: ${JSON.stringify({ delta: chunk })}\n\n`)
        }

        reply.raw.write(`data: ${JSON.stringify({ done: true })}\n\n`)
        reply.raw.end()
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AI 服务异常'
        reply.raw.write(`data: ${JSON.stringify({ error: message })}\n\n`)
        reply.raw.end()
      }
    },
  )
}
