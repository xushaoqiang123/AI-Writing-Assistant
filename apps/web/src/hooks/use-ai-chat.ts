'use client'

import { useState, useRef, useCallback } from 'react'
import { toast } from 'sonner'

type Message = {
  id: string
  role: 'user' | 'assistant'
  content: string
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

async function getValidToken(): Promise<string | null> {
  let token = localStorage.getItem('accessToken')
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/')
    const payload = JSON.parse(atob(base64))
    if (Date.now() < payload.exp * 1000 - 60_000) return token
  } catch {}

  const refreshToken = localStorage.getItem('refreshToken')
  if (!refreshToken) return null
  try {
    const res = await fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${refreshToken}` },
    })
    const data = await res.json()
    if (data.success) {
      localStorage.setItem('accessToken', data.data.accessToken)
      return data.data.accessToken
    }
  } catch {}
  localStorage.clear()
  window.location.href = '/zh-CN/login'
  return null
}

export function useAiChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const conversationIdRef = useRef<string | null>(null)
  const streamRef = useRef('')
  const abortRef = useRef<AbortController | null>(null)

  const send = useCallback(async (opts?: { documentContext?: string }) => {
    const text = input.trim()
    if (!text || loading) return

    setLoading(true)
    setInput('')
    streamRef.current = ''

    const userMsg: Message = {
      id: `user_${Date.now()}`,
      role: 'user',
      content: text,
    }

    setMessages((prev) => [...prev, userMsg])

    const token = await getValidToken()
    if (!token) {
      toast.error('登录已过期，请重新登录')
      setLoading(false)
      return
    }

    abortRef.current = new AbortController()

    try {
      const res = await fetch(`${API_BASE}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          conversationId: conversationIdRef.current ?? undefined,
          message: text,
          documentContext: opts?.documentContext ?? undefined,
        }),
        signal: abortRef.current.signal,
      })

      if (!res.ok) throw new Error(`请求失败 (${res.status})`)

      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      if (!reader) throw new Error('无法读取响应')
      let fullReply = ''
      let convId = conversationIdRef.current

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        const lines = chunk.split('\n')

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6)
          if (!data.trim()) continue

          try {
            const parsed = JSON.parse(data)

            // 首次收到 conversationId
            if (parsed.conversationId) {
              convId = parsed.conversationId
              conversationIdRef.current = convId
              continue
            }

            if (parsed.delta) {
              fullReply += parsed.delta
              streamRef.current = fullReply

              setMessages((prev) => {
                const hasAssistant = prev[prev.length - 1]?.role === 'assistant'
                return hasAssistant
                  ? prev.map((m, i) =>
                      i === prev.length - 1 ? { id: m.id, role: 'assistant', content: fullReply } : m,
                    )
                  : [...prev, { id: `ai_${Date.now()}`, role: 'assistant', content: fullReply }]
              })
            }

            if (parsed.error) throw new Error(parsed.error)
            if (parsed.done) break
          } catch (e) {
            if (e instanceof Error && e.message !== 'Unexpected end of JSON input') throw e
          }
        }
      }
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        toast.error(err.message)
      }
    } finally {
      setLoading(false)
      abortRef.current = null
    }
  }, [input, loading])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    setLoading(false)
  }, [])

  const clear = useCallback(() => {
    setMessages([])
    setInput('')
    conversationIdRef.current = null
    streamRef.current = ''
  }, [])

  return { messages, input, setInput, send, clear, cancel, loading }
}
