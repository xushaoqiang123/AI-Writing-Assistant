import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

const updateSchema = z.object({
  title: z.string().max(200).optional(),
  content: z.string().optional(),
})

export async function documentUpdateRoutes(app: FastifyInstance): Promise<void> {
  app.patch(
    '/api/documents/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const paramsSchema = z.object({ id: z.string() })
      const { id } = paramsSchema.parse(request.params as object)
      const parsed = updateSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid input' },
        })
      }

      const { sub } = request.user as { sub: string }
      const doc = await prisma.document.findUnique({ where: { id } })
      if (!doc || doc.userId !== sub) {
        return reply.status(404).send({
          success: false,
          error: { code: 'DOCUMENT_NOT_FOUND', message: '文档不存在' },
        })
      }

      const data: Record<string, string | number> = {}
      if (parsed.data.title !== undefined) data.title = parsed.data.title
      if (parsed.data.content !== undefined) {
        data.content = parsed.data.content
        try {
          data.plainText = JSON.parse(parsed.data.content)
            ?.content?.map((n: { content?: Array<{ text?: string }> }) =>
              n.content?.map((t: { text?: string }) => t.text).join(' ') ?? '',
            )
            .join('\n') ?? ''
        } catch {
          data.plainText = parsed.data.content
        }
        data.wordCount = (data.plainText as string).length
      }

      await prisma.document.update({ where: { id }, data })

      return reply.send({ success: true })
    },
  )
}

export async function documentDeleteRoutes(app: FastifyInstance): Promise<void> {
  app.delete(
    '/api/documents/:id',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const paramsSchema = z.object({ id: z.string() })
      const { id } = paramsSchema.parse(request.params as object)
      const { sub } = request.user as { sub: string }

      const doc = await prisma.document.findUnique({ where: { id } })
      if (!doc || doc.userId !== sub) {
        return reply.status(404).send({
          success: false,
          error: { code: 'DOCUMENT_NOT_FOUND', message: '文档不存在' },
        })
      }

      await prisma.document.update({
        where: { id },
        data: { deletedAt: new Date() },
      })

      return reply.send({ success: true })
    },
  )
}
