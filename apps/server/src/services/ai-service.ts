import { buildPrompt, type AiAction } from '../lib/prompts/index.js'

const AI_API_KEY = process.env.DEEPSEEK_API_KEY || ''
const AI_MODEL = process.env.DEFAULT_AI_MODEL || 'deepseek-chat'
const VALID_MODELS = ['deepseek-chat', 'deepseek-reasoner']

function normalizeModel(model?: string): string {
  return model && VALID_MODELS.includes(model) ? model : AI_MODEL
}

// 检查 API Key 是否有效（排除占位符）
function isValidApiKey(key: string): boolean {
  return key.length > 0
    && !key.startsWith('sk-...')
    && !key.includes('change-me')
    && !key.includes('your-key')
}

/**
 * AI 服务 — 封装模型调用逻辑
 *
 * 支持两种模式：
 * 1. 真实 API：设置 DEEPSEEK_API_KEY 后调用 DeepSeek
 * 2. Mock 模式：未设置 API Key 时返回模拟结果（用于开发测试）
 */
export const aiService = {
  async executeInline(params: {
    userId: string
    action: AiAction
    text: string
    tone?: string
    documentContext?: string
    apiKey?: string | null
    model?: string
  }): Promise<AsyncGenerator<string>> {
    const systemPrompt = buildPrompt(params.action, { tone: params.tone ?? 'formal' })
    const key = params.apiKey || AI_API_KEY
    const model = normalizeModel(params.model)

    if (!isValidApiKey(key)) {
      return mockStream(params.action, params.text)
    }

    return deepseekStream(systemPrompt, params.text, key, model)
  },

  async executeChat(params: {
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
    apiKey?: string | null
    model?: string
  }): Promise<AsyncGenerator<string>> {
    const key = params.apiKey || AI_API_KEY
    const model = normalizeModel(params.model)

    if (!isValidApiKey(key)) {
      return mockChatStream()
    }

    return deepseekChatStream(params.messages, key, model)
  },
}

// ============================
// DeepSeek API 流式调用 (OpenAI 兼容)
// ============================
async function* deepseekStream(
  systemPrompt: string,
  userText: string,
  apiKey: string,
  model: string,
): AsyncGenerator<string> {
  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: 0.7,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userText },
      ],
      stream: true,
    }),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`DeepSeek API error: ${response.status} — ${err}`)
  }

  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (!data || data === '[DONE]') continue

      try {
        const parsed = JSON.parse(data)
        // DeepSeek/OpenAI 格式: choices[0].delta.content
        const content = parsed?.choices?.[0]?.delta?.content
        if (content) {
          yield content
        }
      } catch {
        // 忽略解析错误
      }
    }
  }
}

// ============================
// DeepSeek Chat 流式调用（OpenAI 兼容，传入完整 messages）
// ============================
async function* deepseekChatStream(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  apiKey: string,
  model: string,
): AsyncGenerator<string> {
  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature: 0.7,
      messages,
      stream: true,
    }),
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`DeepSeek API error: ${response.status} — ${err}`)
  }

  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue
      const data = line.slice(6).trim()
      if (!data || data === '[DONE]') continue

      try {
        const parsed = JSON.parse(data)
        const content = parsed?.choices?.[0]?.delta?.content
        if (content) yield content
      } catch {
        // 忽略解析错误
      }
    }
  }
}

// ============================
// Mock 聊天流（开发降级）
// ============================
async function* mockChatStream(): AsyncGenerator<string> {
  const responses = [
    '您好！我是 AI 写作助手。我可以帮您润色文字、扩写内容、提供写作建议等。请问您需要什么帮助？',
    '当然可以！请告诉我您想写什么类型的文章，以及具体的主题和要求，我来帮您生成大纲。',
    '好的，我来帮您分析这段文字。从结构上看，逻辑还比较清晰，但有几个地方可以优化。',
    '我理解您的需求。让我来为您写一段新的内容。',
    '您好！有什么可以帮您的吗？您可以让我润色、扩写、缩写当前选中的文字，或者讨论写作方向。',
  ]

  const response = responses[Math.floor(Math.random() * responses.length)]!

  // 模拟打字机效果
  for (let i = 0; i < response!.length; i += 3) {
    yield response!.slice(i, i + 3)
    await new Promise((r) => setTimeout(r, 20))
  }
}

// ============================
// Mock 流式（开发环境降级方案）
// ============================
async function* mockStream(action: AiAction, text: string): AsyncGenerator<string> {
  const results: Record<AiAction, string> = {
    polish: polishMock(text),
    expand: expandMock(text),
    shorten: shortenMock(text),
    correct: correctMock(text),
  }

  const result = results[action]

  // 模拟打字机效果：逐字流式输出
  for (let i = 0; i < result.length; i += 3) {
    yield result.slice(i, i + 3)
    await new Promise((r) => setTimeout(r, 15))
  }
}

function polishMock(text: string): string {
  return text
    .replace(/\s{2,}/g, ' ')
    .replace(/，,/g, '，')
    .replace(/\.,/g, '。')
    .trim()
    + '\n\n✨ 已润色（Mock — 配置 DEEPSEEK_API_KEY 启用 AI）'
}

function expandMock(text: string): string {
  return text + '\n\n此外，这一点也值得我们进一步思考。在实际应用中，上述观点还可以从多个角度加以拓展和深化，从而形成更加完整的认知框架。\n\n📝 已扩写（Mock — 配置 DEEPSEEK_API_KEY 启用 AI）'
}

function shortenMock(text: string): string {
  const sentences = text.split(/[。！？.!?]/).filter(Boolean)
  const shortened = sentences.slice(0, Math.ceil(sentences.length / 2)).join('。') + '。'
  return shortened + '\n\n📄 已缩写（Mock — 配置 DEEPSEEK_API_KEY 启用 AI）'
}

function correctMock(text: string): string {
  return text
    .replace(/的的/g, '的')
    .replace(/了了/g, '了')
    .replace(/\s{2,}/g, ' ')
    .trim()
    + '\n\n🔍 已纠错（Mock — 配置 DEEPSEEK_API_KEY 启用 AI）'
}
