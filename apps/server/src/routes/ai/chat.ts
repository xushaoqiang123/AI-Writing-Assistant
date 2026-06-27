import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { aiService } from '../../services/ai-service.js'
import { buildChatSystemPrompt } from '../../lib/prompts/chat.js'

const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().min(1).max(10000),
  documentContext: z.string().max(10000).optional(),
  documentId: z.string().optional(),
})

export async function aiChatRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/ai/chat',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const parsed = chatSchema.safeParse(request.body)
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
      const { conversationId, message, documentContext, documentId } = parsed.data

      // 读取用户设置
      const user = await prisma.user.findUnique({
        where: { id: sub },
        select: { deepseekApiKey: true, preferredModel: true },
      })

      // 查找或创建对话
      let convId = conversationId
      if (!convId) {
        const conv = await prisma.chatConversation.create({
          data: {
            userId: sub,
            title: message.slice(0, 80),
            documentId: documentId ?? null,
          },
        })
        convId = conv.id
      }

      // 保存用户消息
      await prisma.chatMessage.create({
        data: {
          conversationId: convId,
          role: 'user',
          content: message,
        },
      })

      // 获取对话历史（最近 20 条）
      const history = await prisma.chatMessage.findMany({
        where: { conversationId: convId },
        orderBy: { createdAt: 'asc' },
        take: 20,
      })

      // CORS 头（reply.raw 不走 Fastify hooks）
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

      // 立即返回 conversationId 方便前端建立连接
      reply.raw.write(`data: ${JSON.stringify({ conversationId: convId })}\n\n`)

      try {
        // 构建 messages 数组
        const systemMessages = [
          {
            role: 'system' as const,
            content: buildChatSystemPrompt(),
          },
        ]

        // 注入文档上下文
        if (documentContext) {
          systemMessages.push({
            role: 'system' as const,
            content: `The user is currently editing the following document. Use this as context for your responses:\n\n${documentContext.slice(0, 6000)}`,
          })
        }

        const chatMessages = history.map((m) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content,
        }))

        const allMessages = [...systemMessages, ...chatMessages]

        // 调用 AI（OpenAI 兼容格式）
        const stream = await aiService.executeChat({
          messages: allMessages as Array<{
            role: 'system' | 'user' | 'assistant'
            content: string
          }>,
          apiKey: user?.deepseekApiKey,
          model: user?.preferredModel,
        })

        let fullReply = ''

        for await (const chunk of stream) {
          fullReply += chunk
          reply.raw.write(`data: ${JSON.stringify({ delta: chunk })}\n\n`)
        }

        // 保存 AI 回复
        if (fullReply) {
          await prisma.chatMessage.create({
            data: {
              conversationId: convId,
              role: 'assistant',
              content: fullReply,
            },
          })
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

  // 获取对话历史列表
  app.get(
    '/api/ai/conversations',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { sub } = request.user as { sub: string }

      const conversations = await prisma.chatConversation.findMany({
        where: { userId: sub },
        orderBy: { updatedAt: 'desc' },
        take: 50,
        select: {
          id: true,
          title: true,
          documentId: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { messages: true } },
        },
      })

      return reply.send({ success: true, data: { conversations } })
    },
  )
}
