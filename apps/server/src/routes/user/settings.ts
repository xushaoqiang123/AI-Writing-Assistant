import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

const settingsSchema = z.object({
  deepseekApiKey: z.string().max(200).optional(),
  preferredModel: z.string().max(100).optional(),
})

export async function userSettingsRoutes(app: FastifyInstance): Promise<void> {
  // 获取用户设置
  app.get(
    '/api/user/settings',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { sub } = request.user as { sub: string }

      const user = await prisma.user.findUnique({
        where: { id: sub },
        select: {
          deepseekApiKey: true,
          preferredModel: true,
        },
      })

      if (!user) {
        return reply.status(404).send({
          success: false,
          error: { code: 'USER_NOT_FOUND', message: '用户不存在' },
        })
      }

      // 标准化模型名（纠正旧数据中的无效值）
      const validModels = ['deepseek-chat', 'deepseek-reasoner']
      const model = validModels.includes(user.preferredModel) ? user.preferredModel : 'deepseek-chat'

      // 返回时脱敏 API Key
      return reply.send({
        success: true,
        data: {
          deepseekApiKey: maskKey(user.deepseekApiKey),
          hasApiKey: !!user.deepseekApiKey,
          preferredModel: model,
        },
      })
    },
  )

  // 更新用户设置
  app.put(
    '/api/user/settings',
    { preHandler: [app.authenticate] },
    async (request, reply) => {
      const { sub } = request.user as { sub: string }
      const parsed = settingsSchema.safeParse(request.body)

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

      const data: Record<string, string | null> = {}
      if (parsed.data.deepseekApiKey !== undefined) {
        // 空字符串 = 删除 Key
        data.deepseekApiKey = parsed.data.deepseekApiKey || null
      }
      if (parsed.data.preferredModel !== undefined) {
        const valid = ['deepseek-chat', 'deepseek-reasoner']
        data.preferredModel = valid.includes(parsed.data.preferredModel) ? parsed.data.preferredModel : 'deepseek-chat'
      }

      await prisma.user.update({
        where: { id: sub },
        data,
      })

      return reply.send({ success: true, data: { message: '设置已保存' } })
    },
  )
}

function maskKey(key: string | null | undefined): string | null {
  if (!key) return null
  if (key.length <= 8) return '****'
  return key.slice(0, 4) + '****' + key.slice(-4)
}
