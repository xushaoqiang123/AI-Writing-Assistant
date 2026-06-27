import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { prisma } from '../../lib/prisma.js'

// ============================
// 微信 OAuth 登录
// ============================
//
// ⚠️ 需要配置:
//   1. 在 .env 中设置 WECHAT_APP_ID 和 WECHAT_APP_SECRET
//   2. 在微信开放平台 (open.weixin.qq.com) 注册应用并配置回调域名
//
// OAuth 流程:
//   1. 前端跳转 /api/auth/wechat → 重定向到微信授权页
//   2. 用户扫码授权 → 微信回调 /api/auth/wechat/callback?code=xxx
//   3. 后端用 code 换 access_token → 获取用户信息 → 创建/登录用户 → 返回 JWT

const WECHAT_APP_ID = process.env.WECHAT_APP_ID || ''
const WECHAT_APP_SECRET = process.env.WECHAT_APP_SECRET || ''

export async function wechatRoutes(app: FastifyInstance): Promise<void> {
  // 第一步：跳转微信授权页
  app.get('/api/auth/wechat', async (_request, reply) => {
    if (!WECHAT_APP_ID) {
      return reply.status(501).send({
        success: false,
        error: { code: 'NOT_CONFIGURED', message: '微信登录尚未配置（缺少 WECHAT_APP_ID）' },
      })
    }

    const redirectUri = `${process.env.SERVER_URL}/api/auth/wechat/callback`
    const state = Math.random().toString(36).slice(2)

    const url = new URL('https://open.weixin.qq.com/connect/qrconnect')
    url.searchParams.set('appid', WECHAT_APP_ID)
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'snsapi_login')
    url.searchParams.set('state', state)

    return reply.redirect(url.toString() + '#wechat_redirect')
  })

  // 第二步：微信回调处理
  app.get('/api/auth/wechat/callback', async (request, reply) => {
    const querySchema = z.object({
      code: z.string(),
      state: z.string().optional(),
    })

    const parsed = querySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.redirect(
        `${process.env.CORS_ORIGINS?.split(',')[0] ?? 'http://localhost:3000'}/zh-CN/login?error=invalid_callback`,
      )
    }

    if (!WECHAT_APP_ID || !WECHAT_APP_SECRET) {
      return reply.redirect(
        `${process.env.CORS_ORIGINS?.split(',')[0] ?? 'http://localhost:3000'}/zh-CN/login?error=not_configured`,
      )
    }

    // 用 code 换取 access_token
    const tokenUrl = new URL('https://api.weixin.qq.com/sns/oauth2/access_token')
    tokenUrl.searchParams.set('appid', WECHAT_APP_ID)
    tokenUrl.searchParams.set('secret', WECHAT_APP_SECRET)
    tokenUrl.searchParams.set('code', parsed.data.code)
    tokenUrl.searchParams.set('grant_type', 'authorization_code')

    let tokenData: { openid?: string; unionid?: string; errcode?: number; errmsg?: string }
    try {
      const res = await fetch(tokenUrl.toString())
      tokenData = await res.json() as typeof tokenData
    } catch {
      return reply.redirect(
        `${process.env.CORS_ORIGINS?.split(',')[0] ?? 'http://localhost:3000'}/zh-CN/login?error=wechat_api_error`,
      )
    }

    if (tokenData.errcode) {
      return reply.redirect(
        `${process.env.CORS_ORIGINS?.split(',')[0] ?? 'http://localhost:3000'}/zh-CN/login?error=wechat_auth_failed`,
      )
    }

    const unionId = tokenData.unionid ?? tokenData.openid
    if (!unionId) {
      return reply.redirect(
        `${process.env.CORS_ORIGINS?.split(',')[0] ?? 'http://localhost:3000'}/zh-CN/login?error=no_wechat_id`,
      )
    }

    // 查找或创建用户
    let user = await prisma.user.findFirst({
      where: { email: `wechat:${unionId}` },
    })

    if (!user) {
      user = await prisma.user.create({
        data: {
          email: `wechat:${unionId}`,
          passwordHash: '',
          name: `微信用户_${unionId.slice(0, 6)}`,
        },
      })
    }

    // 签发 JWT
    const accessToken = await reply.jwtSign(
      { sub: user.id, email: user.email },
      { expiresIn: '3h' },
    )

    const refreshToken = await reply.jwtSign(
      { sub: user.id, email: user.email, type: 'refresh' },
      { expiresIn: '7d' },
    )

    // 重定向到前端（携带 token）
    const redirectUrl = new URL(
      `${process.env.CORS_ORIGINS?.split(',')[0] ?? 'http://localhost:3000'}/zh-CN/documents`,
    )
    redirectUrl.searchParams.set('accessToken', accessToken)
    redirectUrl.searchParams.set('refreshToken', refreshToken)

    return reply.redirect(redirectUrl.toString())
  })
}
