import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

const createDocumentSchema = z.object({
  title: z.string().max(200).optional(),
  templateId: z.string().optional(),
  content: z.string().optional(),
})

export async function documentCreateRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/api/documents',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const parsed = createDocumentSchema.safeParse(request.body)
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
      const { title, content } = parsed.data

      const doc = await prisma.document.create({
        data: {
          userId: sub,
          title: title ?? 'Untitled',
          content: content ?? '{}',
          plainText: content ?? '',
          wordCount: (content ?? '').length,
        },
      })

      return reply.status(201).send({
        success: true,
        data: {
          id: doc.id,
          title: doc.title,
          status: doc.status,
          wordCount: doc.wordCount,
          createdAt: doc.createdAt.toISOString(),
          updatedAt: doc.updatedAt.toISOString(),
        },
      })
    },
  )
}
