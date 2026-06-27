import type { FastifyInstance } from 'fastify'
import { userRepository } from '../../lib/user-repository.js'

export async function refreshRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/refresh', async (request, reply) => {
    try {
      await request.jwtVerify()
    } catch {
      return reply.status(401).send({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired refresh token' },
      })
    }

    const payload = request.user as { sub: string; email: string; type?: string }
    if (payload.type !== 'refresh') {
      return reply.status(401).send({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not a refresh token' },
      })
    }

    const user = await userRepository.findById(payload.sub)
    if (!user) {
      return reply.status(401).send({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'User not found' },
      })
    }

    const accessToken = await reply.jwtSign(
      { sub: user.id, email: user.email },
      { expiresIn: '3h' },
    )

    return reply.send({
      success: true,
      data: { accessToken },
    })
  })
}
