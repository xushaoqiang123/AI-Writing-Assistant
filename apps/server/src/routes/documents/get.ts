import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

export async function documentGetRoutes(app: FastifyInstance): Promise<void> {
  app.get(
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

      return reply.send({
        success: true,
        data: {
          id: doc.id,
          title: doc.title,
          content: JSON.parse(doc.content),
          plainText: doc.plainText,
          status: doc.status,
          wordCount: doc.wordCount,
          createdAt: doc.createdAt.toISOString(),
          updatedAt: doc.updatedAt.toISOString(),
        },
      })
    },
  )
}
