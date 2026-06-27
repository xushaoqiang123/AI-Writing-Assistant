'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { LayoutTemplate, Sparkles, Loader2, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'
const categories = ['office', 'creative', 'academic', 'social', 'marketing'] as const

interface TemplateItem {
  id: string
  key: string
  category: string
  title: string
  titleEn: string | null
  description: string
  descriptionEn: string | null
  icon: string
  isFavorite: boolean
}

interface TemplateField {
  key: string
  label: string
  labelEn?: string
  type: 'text' | 'textarea' | 'select'
  required: boolean
  placeholder?: string
  placeholderEn?: string
  options?: { value: string; label: string; labelEn?: string }[]
}

async function getToken(): Promise<string | null> {
  const token = localStorage.getItem('accessToken')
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
  return null
}

/** 将纯文本段落转换为 Tiptap JSON 文档 */
function textToTiptapDoc(text: string) {
  const lines = text.split('\n')
  const content = lines
    .filter((line) => line.trim())
    .map((line) => ({
      type: 'paragraph' as const,
      content: [{ type: 'text' as const, text: line }],
    }))

  if (content.length === 0) {
    content.push({ type: 'paragraph' as const, content: [{ type: 'text' as const, text: '' }] })
  }

  return { type: 'doc', content }
}

export default function TemplatesPage() {
  const t = useTranslations()
  const router = useRouter()
  const [items, setItems] = useState<TemplateItem[]>([])
  const [activeCategory, setActiveCategory] = useState('office')
  const [loading, setLoading] = useState(true)

  // 模态框状态
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<{
    title: string
    fields: TemplateField[]
    prompt: string
  } | null>(null)
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({})
  const [generating, setGenerating] = useState(false)
  const [genStream, setGenStream] = useState('')

  // 加载模板列表
  const loadTemplates = async () => {
    setLoading(true)
    const data = await api.get<{ items: TemplateItem[] }>('/api/templates')
    if (data.success) {
      setItems(data.data!.items)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadTemplates()
  }, [])

  // 加载选中模板详情
  const selectTemplate = async (id: string) => {
    setSelectedId(id)
    setFieldValues({})
    setGenStream('')

    const token = await getToken()
    if (!token) return

    try {
      const res = await fetch(`${API_BASE}/api/templates/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        setSelectedDetail(data.data)

        // 初始化字段默认值
        const defaults: Record<string, string> = {}
        for (const f of data.data.fields as TemplateField[]) {
          if (f.type === 'select' && f.options && f.options.length > 0) {
            defaults[f.key] = f.options[0]!.value
          }
        }
        setFieldValues(defaults)
      }
    } catch {
      toast.error('加载模板详情失败')
    }
  }

  // 生成
  const handleGenerate = async () => {
    if (!selectedId || !selectedDetail) return

    // 检查必填字段
    for (const f of selectedDetail.fields) {
      if (f.required && !fieldValues[f.key]?.trim()) {
        toast.warning(`请填写「${f.label}」`)
        return
      }
    }

    setGenerating(true)
    setGenStream('')

    const token = await getToken()
    if (!token) return

    try {
      const res = await fetch(`${API_BASE}/api/templates/${selectedId}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ fieldValues, locale: 'zh-CN' }),
      })

      const reader = res.body?.getReader()
      const decoder = new TextDecoder()
      let content = ''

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
                content += parsed.delta
                setGenStream(content)
              }
              if (parsed.done) {
                content = parsed.content || content
              }
              if (parsed.error) throw new Error(parsed.error)
            } catch (e) {
              if (e instanceof Error && e.message !== 'Unexpected end of JSON input') throw e
            }
          }
        }
      }

      if (content) {
        // 将纯文本转换为 Tiptap JSON 格式
        const tiptapDoc = textToTiptapDoc(content)

        // 生成完毕 → 新建文档并跳转到编辑器
        const createRes = await fetch(`${API_BASE}/api/documents`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ title: selectedDetail.title, content: JSON.stringify(tiptapDoc) }),
        })
        const createData = await createRes.json()
        if (createData.success) {
          toast.success('已生成初稿')
          setSelectedId(null)
          setSelectedDetail(null)
          router.push(`/zh-CN/editor/${createData.data.id}`)
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '生成失败')
    } finally {
      setGenerating(false)
      setGenStream('')
    }
  }

  const filtered = items.filter((item) => item.category === activeCategory)

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b px-6 py-4">
        <h1 className="text-xl font-semibold">{t('templates.title')}</h1>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 border-b px-6 py-2 overflow-x-auto">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={cn(
              'whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors',
              activeCategory === cat
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            {t(`templates.categories.${cat}`)}
          </button>
        ))}
      </div>

      {/* Template grid */}
      <div className="flex-1 overflow-auto px-6 py-6">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center">
            <LayoutTemplate className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-muted-foreground">{t('templates.emptyState')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => (
              <button
                key={item.id}
                onClick={() => selectTemplate(item.id)}
                className="group relative rounded-xl border bg-background p-5 text-left transition-all hover:shadow-md hover:border-primary/50"
              >
                <div className="mb-3 text-2xl">{item.icon}</div>
                <h3 className="mb-1 font-medium">{item.title}</h3>
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {item.description}
                </p>
                {item.isFavorite && (
                  <Star className="absolute right-3 top-3 h-4 w-4 fill-yellow-400 text-yellow-400" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Preview & Generate Modal */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 backdrop-blur-sm overflow-y-auto pt-[5vh] pb-8">
          <div className="w-full max-w-lg rounded-2xl border bg-background shadow-xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b px-6 py-4">
              <h2 className="text-lg font-semibold">{selectedDetail.title}</h2>
              <button
                onClick={() => { setSelectedId(null); setSelectedDetail(null); setGenStream('') }}
                className="rounded-md p-1 text-muted-foreground hover:bg-accent"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Fields form */}
            <div className="space-y-4 px-6 py-4 max-h-[60vh] overflow-y-auto">
              {selectedDetail.fields.map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-sm font-medium">
                    {field.label}
                    {field.required && <span className="ml-1 text-red-500">*</span>}
                  </label>

                  {field.type === 'textarea' ? (
                    <textarea
                      value={fieldValues[field.key] ?? ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      rows={3}
                      placeholder={field.placeholder}
                      className="w-full resize-none rounded-lg border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={fieldValues[field.key] ?? ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full rounded-lg border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={fieldValues[field.key] ?? ''}
                      onChange={(e) =>
                        setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      placeholder={field.placeholder}
                      className="w-full rounded-lg border px-3 py-2 text-sm focus:border-primary focus:outline-none"
                    />
                  )}
                </div>
              ))}

              {/* Stream preview */}
              {genStream && (
                <div className="rounded-lg border bg-muted/30 p-4">
                  <p className="text-sm whitespace-pre-wrap">{genStream}</p>
                  {generating && (
                    <span className="mt-1 inline-block h-4 w-2 animate-pulse bg-primary" />
                  )}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-3 border-t px-6 py-4">
              <button
                onClick={() => { setSelectedId(null); setSelectedDetail(null); setGenStream('') }}
                className="flex-1 rounded-lg border bg-background px-4 py-2 text-sm hover:bg-accent"
              >
                取消
              </button>
              <button
                onClick={handleGenerate}
                disabled={generating}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    生成中...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    {t('templates.generate')}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
