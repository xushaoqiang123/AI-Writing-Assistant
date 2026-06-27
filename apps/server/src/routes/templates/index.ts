import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'
import { aiService } from '../../services/ai-service.js'

export async function templateRoutes(app: FastifyInstance): Promise<void> {
  // ============================
  // 获取模板列表（按分类分组）
  // ============================
  app.get(
    '/api/templates',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { sub } = request.user as { sub: string }

      const templates = await prisma.template.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
        select: {
          id: true,
          key: true,
          category: true,
          title: true,
          titleEn: true,
          description: true,
          descriptionEn: true,
          icon: true,
        },
      })

      // 获取用户的收藏标记
      const userTemplates = await prisma.userTemplate.findMany({
        where: { userId: sub, isFavorite: true },
      })
      const favKeys = new Set(userTemplates.map((ut) => ut.templateId))

      const items = templates.map((t) => ({
        ...t,
        isFavorite: favKeys.has(t.id),
      }))

      return reply.send({ success: true, data: { items } })
    },
  )

  // ============================
  // 获取单个模板详情（含字段定义）
  // ============================
  app.get(
    '/api/templates/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const paramsSchema = z.object({ id: z.string() })
      const { id } = paramsSchema.parse(request.params as object)

      const template = await prisma.template.findUnique({
        where: { id },
      })

      if (!template) {
        return reply.status(404).send({
          success: false,
          error: { code: 'TEMPLATE_NOT_FOUND', message: '模板不存在' },
        })
      }

      return reply.send({
        success: true,
        data: {
          ...template,
          fields: JSON.parse(template.fields),
        },
      })
    },
  )

  // ============================
  // 使用模板生成内容
  // ============================
  app.post(
    '/api/templates/:id/generate',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const paramsSchema = z.object({ id: z.string() })
      const bodySchema = z.object({
        fieldValues: z.record(z.string()),
        locale: z.enum(['zh-CN', 'en-US']).default('zh-CN'),
      })

      const { id } = paramsSchema.parse(request.params as object)
      const parsed = bodySchema.safeParse(request.body)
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
      const { fieldValues, locale } = parsed.data

      // 读取模板
      const template = await prisma.template.findUnique({ where: { id } })
      if (!template) {
        return reply.status(404).send({
          success: false,
          error: { code: 'TEMPLATE_NOT_FOUND', message: '模板不存在' },
        })
      }

      // 读取用户设置（API Key）
      const user = await prisma.user.findUnique({
        where: { id: sub },
        select: { deepseekApiKey: true, preferredModel: true },
      })

      // 构建 Prompt：System Prompt + 字段值拼接
      const fieldsObj = JSON.parse(template.fields) as Array<{
        key: string
        label: string
        labelEn?: string
        type: string
      }>

      const fieldLines = fieldsObj
        .map((f) => {
          const value = fieldValues[f.key]
          const fn = locale === 'en-US' ? (f.labelEn ?? f.label) : f.label
          return value ? `- ${fn}: ${value}` : null
        })
        .filter(Boolean)
        .join('\n')

      const userMessage = `User Information:\n${fieldLines}\n\nGenerate the document based on the above information and the instructions in the system prompt. Language: ${locale === 'zh-CN' ? '中文' : locale}.`

      // CORS 头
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
        const stream = await aiService.executeChat({
          messages: [
            { role: 'system', content: template.prompt },
            { role: 'user', content: userMessage },
          ],
          apiKey: user?.deepseekApiKey,
          model: user?.preferredModel,
        })

        let fullContent = ''
        for await (const chunk of stream) {
          fullContent += chunk
          reply.raw.write(`data: ${JSON.stringify({ delta: chunk })}\n\n`)
        }

        reply.raw.write(`data: ${JSON.stringify({ done: true, content: fullContent })}\n\n`)
        reply.raw.end()
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AI 服务异常'
        reply.raw.write(`data: ${JSON.stringify({ error: message })}\n\n`)
        reply.raw.end()
      }
    },
  )

  // ============================
  // 收藏/取消收藏模板
  // ============================
  app.post(
    '/api/templates/:id/favorite',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const paramsSchema = z.object({ id: z.string() })
      const { id } = paramsSchema.parse(request.params as object)
      const { sub } = request.user as { sub: string }

      const existing = await prisma.userTemplate.findUnique({
        where: { userId_templateId: { userId: sub, templateId: id } },
      })

      if (existing) {
        await prisma.userTemplate.update({
          where: { id: existing.id },
          data: { isFavorite: !existing.isFavorite },
        })
      } else {
        await prisma.userTemplate.create({
          data: { userId: sub, templateId: id, isFavorite: true },
        })
      }

      return reply.send({ success: true })
    },
  )
}
