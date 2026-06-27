import type { DocContent } from './document'

// ============================
// 通用 API 类型
// ============================

/** 统一 API 响应包装 */
export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: ApiError
}

/** API 错误结构 */
export interface ApiError {
  code: string
  message: string
  details?: Record<string, string>
}

/** 分页响应 */
export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}

// ============================
// 文档相关
// ============================

export interface CreateDocumentRequest {
  title?: string
  templateId?: string
}

export interface UpdateDocumentRequest {
  title?: string
  content?: DocContent
}

export interface DocumentListItem {
  id: string
  title: string
  wordCount: number
  status: 'draft' | 'published' | 'archived'
  updatedAt: string
}

// ============================
// AI 内联操作
// ============================

export type AiAction = 'polish' | 'expand' | 'shorten' | 'correct' | 'translate' | 'tone' | 'continue'

export interface AiInlineRequest {
  text: string
  action: AiAction
  tone?: 'formal' | 'casual' | 'humorous' | 'academic' | 'enthusiastic' | 'empathetic'
  targetLocale?: 'zh-CN' | 'en-US'
  documentContext?: string
  length?: 'moderate' | 'substantial' | 'brief' | 'ultra-brief'
}

export interface AiInlineResponse {
  result: string
  tokensUsed: number
}

// ============================
// AI 对话
// ============================

export interface ChatRequest {
  conversationId?: string
  message: string
  documentId?: string
  documentContext?: string
}

// ============================
// 认证
// ============================

export interface RegisterRequest {
  email: string
  password: string
  name?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthResponse {
  accessToken: string
  user: {
    id: string
    email: string
    name: string | null
    avatarUrl: string | null
  }
}
