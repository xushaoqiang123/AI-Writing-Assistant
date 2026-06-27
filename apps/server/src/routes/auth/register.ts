import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { userRepository, UserExistsError } from '../../lib/user-repository.js'

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
  name: z.string().min(1).max(100).optional(),
})

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/register', async (request, reply) => {
    const parsed = registerSchema.safeParse(request.body)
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

    try {
      const user = await userRepository.create(parsed.data)

      return reply.status(201).send({
        success: true,
        data: { user },
      })
    } catch (err) {
      if (err instanceof UserExistsError) {
        return reply.status(409).send({
          success: false,
          error: { code: 'EMAIL_TAKEN', message: '该邮箱已注册' },
        })
      }
      throw err
    }
  })
}
