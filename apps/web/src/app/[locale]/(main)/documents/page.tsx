'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Plus, FileText, Search, Trash2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

interface DocItem {
  id: string
  title: string
  wordCount: number
  status: string
  updatedAt: string
}

export default function DocumentsPage() {
  const t = useTranslations()
  const router = useRouter()
  const [items, setItems] = useState<DocItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  // 防抖搜索
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(timer)
  }, [search])

  // 加载文档列表
  const loadDocs = async () => {
    setLoading(true)
    const q = debouncedSearch ? `?search=${encodeURIComponent(debouncedSearch)}` : ''
    const data = await api.get<{ items: DocItem[]; total: number; hasMore: boolean }>(
      `/api/documents${q}`,
    )
    if (data.success) {
      setItems(data.data!.items)
    }
    setLoading(false)
  }

  useEffect(() => {
    loadDocs()
  }, [debouncedSearch])

  // 删除文档
  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`确定要删除「${title}」吗？`)) return
    setDeletingId(id)
    const token = localStorage.getItem('accessToken')
    if (!token) return
    try {
      const res = await fetch(`${API_BASE}/api/documents/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data.success) {
        toast.success('已删除')
        setItems((prev) => prev.filter((d) => d.id !== id))
      }
    } catch {
      toast.error('删除失败')
    } finally {
      setDeletingId(null)
    }
  }

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    const now = new Date()
    const diff = now.getTime() - d.getTime()
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
    return d.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })
  }

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-6 py-4">
        <h1 className="text-xl font-semibold">{t('documents.title')}</h1>
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('documents.searchPlaceholder')}
              className="w-56 rounded-lg border bg-background pl-9 pr-3 py-2 text-sm outline-none focus:border-primary placeholder:text-muted-foreground"
            />
          </div>
          <Link
            href="/zh-CN/editor/new"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            {t('documents.create')}
          </Link>
        </div>
      </div>

      {/* Document list */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <FileText className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-muted-foreground">
              {search ? '没有匹配的文档' : t('documents.emptyState')}
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl">
            {items.map((doc) => (
              <div
                key={doc.id}
                className="group flex items-center gap-4 border-b px-6 py-3 transition-colors hover:bg-muted/30"
              >
                {/* Click to edit */}
                <button
                  onClick={() => router.push(`/zh-CN/editor/${doc.id}`)}
                  className="flex flex-1 items-center gap-4 text-left"
                >
                  <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{doc.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(doc.updatedAt)} · {doc.wordCount} 字
                    </p>
                  </div>
                </button>

                {/* Actions */}
                <button
                  onClick={() => handleDelete(doc.id, doc.title)}
                  disabled={deletingId === doc.id}
                  className="shrink-0 rounded-md p-2 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                  title="删除"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
