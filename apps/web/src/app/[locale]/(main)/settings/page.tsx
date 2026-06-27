'use client'

import { useState, useEffect } from 'react'
import { Key, Save, Eye, EyeOff, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'

const MODELS = [
  { value: 'deepseek-chat', label: 'DeepSeek Chat (V3) — 默认通用模型' },
  { value: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1) — 复杂推理' },
]

export default function SettingsPage() {
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('deepseek-chat')
  const [hasKey, setHasKey] = useState(false)
  const [maskedKey, setMaskedKey] = useState<string | null>(null)
  const [showKey, setShowKey] = useState(false)
  const [saving, setSaving] = useState(false)

  // 加载当前设置
  useEffect(() => {
    api.get<{ deepseekApiKey: string | null; hasApiKey: boolean; preferredModel: string }>('/api/user/settings')
      .then((data) => {
        if (data.success) {
          setHasKey(data.data!.hasApiKey)
          setMaskedKey(data.data!.deepseekApiKey)
          setModel(data.data!.preferredModel || 'deepseek-chat')
        }
      })
      .catch(() => {})
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      const data = await api.put<{ message: string }>('/api/user/settings', {
        deepseekApiKey: apiKey || undefined,
        preferredModel: model,
      })

      if (data.success) {
        toast.success('设置已保存')
        setHasKey(!!apiKey)
        setMaskedKey(apiKey ? mask(apiKey) : null)
        if (!apiKey) setApiKey('')
      } else {
        toast.error(data.error?.message ?? '保存失败')
      }
    } catch {
      toast.error('网络错误')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setSaving(true)
    try {
      const data = await api.put<{ message: string }>('/api/user/settings', {
        deepseekApiKey: '',
        preferredModel: model,
      })

      if (data.success) {
        toast.success('API Key 已删除')
        setApiKey('')
        setHasKey(false)
        setMaskedKey(null)
        setShowKey(false)
      }
    } catch {
      toast.error('网络错误')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-6 py-4">
        <h1 className="text-xl font-semibold">设置</h1>
      </div>

      <div className="mx-auto w-full max-w-lg space-y-6 px-6 py-8">
        {/* API Key */}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium">
            <Key className="h-4 w-4 text-muted-foreground" />
            DeepSeek API Key
          </label>

          {hasKey && maskedKey && !showKey ? (
            <div className="flex items-center gap-2">
              <div className="flex-1 rounded-lg border bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                {maskedKey}
              </div>
              <button
                onClick={() => {
                  setShowKey(true)
                  setApiKey('')
                }}
                className="rounded-md p-2 text-muted-foreground hover:bg-accent"
                title="显示/修改"
              >
                <Eye className="h-4 w-4" />
              </button>
              <button
                onClick={handleDelete}
                disabled={saving}
                className="rounded-md p-2 text-red-500 hover:bg-red-50"
                title="删除 Key"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="flex-1 rounded-lg border px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                onClick={() => setShowKey(!showKey)}
                className="rounded-md p-2 text-muted-foreground hover:bg-accent"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            不设置则使用服务器默认 Key。获取 Key：platform.deepseek.com → API Keys
          </p>
        </div>

        {/* Model */}
        <div className="space-y-2">
          <label className="text-sm font-medium">默认模型</label>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-lg border px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? '保存中...' : '保存设置'}
        </button>
      </div>
    </div>
  )
}

function mask(key: string): string {
  if (key.length <= 8) return '****'
  return key.slice(0, 4) + '****' + key.slice(-4)
}
