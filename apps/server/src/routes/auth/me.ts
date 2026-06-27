import type { FastifyInstance } from 'fastify'
import { userRepository } from '../../lib/user-repository.js'

export async function meRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/auth/me', { preHandler: [app.authenticate] }, async (request, reply) => {
    const { sub } = request.user as { sub: string }

    const user = await userRepository.findById(sub)
    if (!user) {
      return reply.status(404).send({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: '用户不存在' },
      })
    }

    return reply.send({
      success: true,
      data: { user },
    })
  })
}
