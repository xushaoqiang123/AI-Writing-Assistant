'use client'

import { useState, useCallback } from 'react'
import type { Editor } from '@tiptap/react'
import { toast } from 'sonner'

type AiAction = 'polish' | 'expand' | 'shorten' | 'correct'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

/**
 * 获取有效的 Access Token（过期则自动刷新）
 */
async function getValidToken(): Promise<string | null> {
  let token = localStorage.getItem('accessToken')
  if (!token) return null

  // 尝试解码 JWT 检查过期时间
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null // 不是合法 JWT

    // JWT 使用 base64url 编码，需要转成 base64
    const base64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))
    const exp = payload.exp * 1000
    const buffer = 60_000 // 提前 1 分钟刷新

    if (Date.now() < exp - buffer) {
      return token // token 仍然有效
    }
  } catch {
    // JWT 解码失败，走刷新流程
  }

  // Token 过期或即将过期，尝试刷新
  const refreshToken = localStorage.getItem('refreshToken')
  if (!refreshToken) return null

  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${refreshToken}` },
    })
    const data = await res.json()
    if (data.success) {
      const newToken = data.data.accessToken
      localStorage.setItem('accessToken', newToken)
      return newToken
    }
  } catch {
    // 刷新失败
  }

  // 刷新彻底失败 → 清空登录态
  localStorage.clear()
  if (typeof window !== 'undefined') {
    window.location.href = '/zh-CN/login'
  }
  return null
}

export function useAiInline(editor: Editor | null) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [actionLabel, setActionLabel] = useState('')

  const executeAction = useCallback(
    async (action: AiAction) => {
      if (!editor) return

      const { from, to } = editor.state.selection
      const selectedText = editor.state.doc.textBetween(from, to)

      if (!selectedText.trim()) {
        toast.warning('请先选中文字')
        return
      }

      const labels: Record<AiAction, string> = {
        polish: '润色中...',
        expand: '扩写中...',
        shorten: '缩写中...',
        correct: '纠错中...',
      }

      setIsProcessing(true)
      setActionLabel(labels[action])

      try {
        // 获取有效 token（自动处理过期刷新）
        const token = await getValidToken()
        if (!token) {
          toast.error('登录已过期，请重新登录')
          return
        }

        const response = await fetch(`${API_BASE}/api/ai/inline`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            text: selectedText,
            action,
            documentContext: getContext(editor, from, to),
          }),
        })

        if (!response.ok) {
          const err = await response.json().catch(() => ({ error: { message: `请求失败 (${response.status})` } }))
          throw new Error(err.error?.message ?? `请求失败 (${response.status})`)
        }

        const reader = response.body?.getReader()
        const decoder = new TextDecoder()
        let result = ''

        if (reader) {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            const chunk = decoder.decode(value, { stream: true })
            const lines = chunk.split('\n')

            for (const line of lines) {
              if (!line.startsWith('data: ')) continue
              const data = line.slice(6)
              try {
                const parsed = JSON.parse(data)
                if (parsed.delta) {
                  result += parsed.delta
                }
                if (parsed.error) {
                  throw new Error(parsed.error)
                }
              } catch (e) {
                if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
                  throw e
                }
              }
            }
          }
        }

        if (result) {
          editor
            .chain()
            .focus()
            .deleteRange({ from, to })
            .insertContent(result)
            .run()

          toast.success('已完成')
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'AI 操作失败'
        toast.error(message)
      } finally {
        setIsProcessing(false)
        setActionLabel('')
      }
    },
    [editor],
  )

  return { executeAction, isProcessing, actionLabel }
}

function getContext(editor: Editor, from: number, to: number): string {
  const doc = editor.state.doc
  const contextBefore = doc.textBetween(Math.max(0, from - 300), from, '\n')
  const contextAfter = doc.textBetween(to, Math.min(doc.content.size, to + 300), '\n')
  return `${contextBefore}[[SELECTION]]${contextAfter}`
}
