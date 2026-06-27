import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { userRepository } from '../../lib/user-repository.js'

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

export async function loginRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body)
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

    const { email, password } = parsed.data

    const user = await userRepository.findByEmail(email)
    if (!user) {
      return reply.status(401).send({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: '邮箱或密码错误' },
      })
    }

    const valid = await userRepository.verifyPassword(user, password)
    if (!valid) {
      return reply.status(401).send({
        success: false,
        error: { code: 'INVALID_CREDENTIALS', message: '邮箱或密码错误' },
      })
    }

    const accessToken = await reply.jwtSign(
      { sub: user.id, email: user.email },
      { expiresIn: '3h' },
    )

    const refreshToken = await reply.jwtSign(
      { sub: user.id, email: user.email, type: 'refresh' },
      { expiresIn: '7d' },
    )

    return reply.send({
      success: true,
      data: {
        accessToken,
        refreshToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
        },
      },
    })
  })
}
