import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

export async function documentListRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/api/documents',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const querySchema = z.object({
        page: z.coerce.number().default(1),
        pageSize: z.coerce.number().max(100).default(20),
        search: z.string().optional(),
      })
      const parsed = querySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid query parameters' },
        })
      }

      const { sub } = request.user as { sub: string }
      const { page, pageSize, search } = parsed.data
      const skip = (page - 1) * pageSize

      const where: Record<string, unknown> = {
        userId: sub,
        deletedAt: null,
      }

      if (search?.trim()) {
        where.OR = [
          { title: { contains: search.trim() } },
          { plainText: { contains: search.trim() } },
        ]
      }

      const [items, total] = await Promise.all([
        prisma.document.findMany({
          where: where as never,
          orderBy: { updatedAt: 'desc' },
          skip,
          take: pageSize,
          select: {
            id: true,
            title: true,
            wordCount: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
        }),
        prisma.document.count({ where: where as never }),
      ])

      return reply.send({
        success: true,
        data: {
          items: items.map((d) => ({
            ...d,
            createdAt: d.createdAt.toISOString(),
            updatedAt: d.updatedAt.toISOString(),
          })),
          total,
          page,
          pageSize,
          hasMore: skip + pageSize < total,
        },
      })
    },
  )
}
