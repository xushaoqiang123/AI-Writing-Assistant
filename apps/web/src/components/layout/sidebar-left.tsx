'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FileText, Plus, Search, Loader2, Trash2 } from 'lucide-react'
import { api } from '@/lib/api-client'
import { toast } from 'sonner'

interface DocItem {
  id: string
  title: string
  wordCount: number
  updatedAt: string
}

export function SidebarLeft() {
  const t = useTranslations()
  const router = useRouter()
  const [collapsed, setCollapsed] = useState(false)
  const [items, setItems] = useState<DocItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  const deleteDoc = async (id: string, title: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!confirm(`删除「${title}」？`)) return
    setDeleting(id)
    try {
      const token = localStorage.getItem('accessToken')
      await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/documents/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      setItems((prev) => prev.filter((d) => d.id !== id))
      toast.success('已删除')
    } catch {
      toast.error('删除失败')
    } finally {
      setDeleting(null)
    }
  }

  useEffect(() => {
    setLoading(true)
    const q = search ? `?search=${encodeURIComponent(search)}&pageSize=50` : '?pageSize=50'
    api.get<{ items: DocItem[] }>(`/api/documents${q}`).then((data) => {
      if (data.success) setItems(data.data!.items)
      setLoading(false)
    })
  }, [search])

  if (collapsed) {
    return (
      <aside className="flex w-12 flex-col items-center border-r bg-muted/20 py-4">
        <button
          onClick={() => setCollapsed(false)}
          className="rounded-md p-2 text-muted-foreground hover:bg-accent"
          title={t('sidebar.expand')}
        >
          <FileText className="h-4 w-4" />
        </button>
      </aside>
    )
  }

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r bg-muted/20">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-sm font-medium">{t('sidebar.documents')}</span>
        <div className="flex items-center gap-1">
          <Link
            href="/zh-CN/editor/new"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
            title={t('documents.create')}
          >
            <Plus className="h-4 w-4" />
          </Link>
          <button
            onClick={() => setCollapsed(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
            title={t('sidebar.collapse')}
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>
      </div>

      <div className="px-3 py-2">
        <div className="flex items-center gap-2 rounded-md border bg-background px-2 py-1.5">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 border-0 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            placeholder={t('documents.searchPlaceholder')}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
            <FileText className="h-8 w-8 text-muted-foreground/30" />
            <p className="mt-2 text-xs text-muted-foreground">{t('documents.emptyState')}</p>
          </div>
        ) : (
          <div className="space-y-0.5 px-2 py-1">
            {items.map((doc) => (
              <div key={doc.id} className="group relative">
                <button
                  onClick={() => router.push(`/zh-CN/editor/${doc.id}`)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{doc.title}</span>
                </button>
                <button
                  onClick={(e) => deleteDoc(doc.id, doc.title, e)}
                  disabled={deleting === doc.id}
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
