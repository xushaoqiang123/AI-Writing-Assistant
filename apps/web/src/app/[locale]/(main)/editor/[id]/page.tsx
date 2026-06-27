'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { use } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { Loader2, Save, Check, CloudOff } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { docSync } from '@/lib/document-sync'

const EditorView = dynamic(
  () => import('@/components/editor/editor-view').then((mod) => mod.EditorView),
  { ssr: false, loading: () => <div className="flex h-full items-center justify-center"><p className="text-sm text-muted-foreground">加载编辑器中...</p></div> },
)

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'

async function getValidToken(): Promise<string | null> {
  let token = localStorage.getItem('accessToken')
  if (!token) return null
  try {
    const parts = token.split('.')
    if (parts.length !== 3) return null
    const base64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/')
    if (Date.now() < JSON.parse(atob(base64)).exp * 1000 - 60_000) return token
  } catch {}
  const rt = localStorage.getItem('refreshToken')
  if (!rt) return null
  try {
    const r = await fetch(`${API_BASE}/api/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${rt}` } })
    const d = await r.json()
    if (d.success) { localStorage.setItem('accessToken', d.data.accessToken); return d.data.accessToken }
  } catch {}
  return null
}

type SaveStatus = 'saved' | 'saving' | 'unsaved'

export default function EditorPage({ params }: { params: Promise<{ id: string; locale: string }> }) {
  const { id } = use(params)
  const t = useTranslations()
  const router = useRouter()
  const [docContent, setDocContent] = useState<object | undefined>(undefined)
  const [docTitle, setDocTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const [online, setOnline] = useState(true)
  const lastContentRef = useRef<string>('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // 监听网络状态
  useEffect(() => {
    setOnline(navigator.onLine)
    const on = () => { setOnline(true); docSync.retryAll() }
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  // 手动保存
  const handleManualSave = async () => {
    if (saveStatus === 'saving') return
    setSaveStatus('saving')
    try {
      await docSync.saveNow(id)
      setSaveStatus('saved')
      toast.success('已保存到云端')
    } catch {
      setSaveStatus('unsaved')
      toast.error('保存失败')
    }
  }

  // 标题修改
  const handleTitleSave = () => {
    setEditingTitle(false)
    const newTitle = titleDraft.trim() || 'Untitled'
    setDocTitle(newTitle)
    docSync.onChange(id, newTitle, lastContentRef.current)
    setSaveStatus('unsaved')
  }

  // 编辑器内容变更 → 立即存 IndexedDB → 2s 后同步云端
  const handleUpdate = useCallback((_json: object, _html: string) => {
    const content = JSON.stringify(_json)
    lastContentRef.current = content
    setSaveStatus('unsaved')

    // docSync 内部处理 IndexedDB 缓存 + 云端同步
    docSync.onChange(id, docTitle || 'Untitled', content)

    // 2s 后更新状态（同步可能还在进行）
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setSaveStatus('saved'), 2500)
  }, [id, docTitle])

  // 加载文档
  useEffect(() => {
    if (id === 'new') {
      (async () => {
        const token = await getValidToken()
        if (!token) { toast.error('登录已过期'); router.push('/zh-CN/login'); return }
        try {
          const r = await fetch(`${API_BASE}/api/documents`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ title: 'Untitled' }) })
          const d = await r.json()
          if (d.success) router.replace(`/zh-CN/editor/${d.data.id}`)
          else { toast.error(d.error?.message ?? '创建失败'); router.push('/zh-CN/documents') }
        } catch { toast.error('网络错误'); router.push('/zh-CN/documents') }
      })()
      return
    }

    (async () => {
      const token = await getValidToken()
      if (!token) { toast.error('登录已过期'); router.push('/zh-CN/login'); return }
      try {
        const r = await fetch(`${API_BASE}/api/documents/${id}`, { headers: { Authorization: `Bearer ${token}` } })
        const d = await r.json()
        if (d.success) {
          setDocContent(d.data.content)
          setDocTitle(d.data.title)
          lastContentRef.current = JSON.stringify(d.data.content)
        } else { toast.error('文档不存在'); router.push('/zh-CN/documents') }
      } catch { toast.error('加载失败'); router.push('/zh-CN/documents') }
      finally { setLoading(false) }
    })()
  }, [id, router])

  if (id === 'new' || loading) {
    return <div className="flex h-full items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
  }

  return (
    <div className="flex h-full flex-col">
      {/* Top bar */}
      <div className="flex items-center gap-3 border-b px-4 py-2">
        {/* 可编辑标题 */}
        {editingTitle ? (
          <input
            autoFocus
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={handleTitleSave}
            onKeyDown={(e) => { if (e.key === 'Enter') handleTitleSave(); if (e.key === 'Escape') setEditingTitle(false) }}
            className="rounded border px-2 py-0.5 text-sm font-medium outline-none focus:border-primary"
          />
        ) : (
          <button
            onClick={() => { setEditingTitle(true); setTitleDraft(docTitle) }}
            className="rounded px-2 py-0.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
            title="点击编辑标题"
          >
            {docTitle || 'Untitled'}
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          {/* 保存状态 */}
          <span className={cn(
            'flex items-center gap-1 text-xs',
            saveStatus === 'saved' && 'text-green-600',
            saveStatus === 'saving' && 'text-muted-foreground',
            saveStatus === 'unsaved' && 'text-amber-600',
          )}>
            {saveStatus === 'saved' && <><Check className="h-3 w-3" />{t('editor.saved')}</>}
            {saveStatus === 'saving' && <><Loader2 className="h-3 w-3 animate-spin" />{t('editor.saving')}</>}
            {saveStatus === 'unsaved' && '未保存'}
          </span>

          {/* 离线指示 */}
          {!online && (
            <span className="flex items-center gap-1 text-xs text-amber-600">
              <CloudOff className="h-3 w-3" /> 离线（本地已保存）
            </span>
          )}

          {/* 手动保存按钮 */}
          <button
            onClick={handleManualSave}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            保存
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <EditorView content={docContent} placeholder={t('editor.placeholder')} onUpdate={handleUpdate} />
      </div>
    </div>
  )
}
