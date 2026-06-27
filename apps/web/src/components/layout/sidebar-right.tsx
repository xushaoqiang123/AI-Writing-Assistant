'use client'

import { useRef, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { MessageSquare, Send, X, Trash2, Square, Bot, User, FileText } from 'lucide-react'
import { useAiChat } from '@/hooks/use-ai-chat'
import { useDocumentContext } from '@/stores/document-context-store'
import { cn } from '@/lib/utils'

export function SidebarRight() {
  const t = useTranslations()
  const { messages, input, setInput, send, clear, cancel, loading } = useAiChat()
  const { plainText } = useDocumentContext()
  const [collapsed, setCollapsed] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  // 新消息时滚动到底部
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = () => {
    send({ documentContext: plainText || undefined })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  if (collapsed) {
    return (
      <aside className="flex w-12 flex-col items-center border-l bg-muted/20 py-4">
        <button
          onClick={() => setCollapsed(false)}
          className="rounded-md p-2 text-muted-foreground hover:bg-accent"
          title={t('sidebar.expand')}
        >
          <MessageSquare className="h-4 w-4" />
        </button>
      </aside>
    )
  }

  return (
    <aside className="flex w-80 shrink-0 flex-col border-l bg-muted/20">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">{t('aiChat.title')}</span>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              onClick={clear}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
              title="清空对话"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={() => setCollapsed(true)}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-accent"
            title={t('sidebar.collapse')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Context indicator */}
      {plainText && (
        <div className="flex items-center gap-1.5 border-b px-4 py-1.5">
          <FileText className="h-3 w-3 text-muted-foreground" />
          <span className="truncate text-xs text-muted-foreground">
            {t('aiChat.contextHint')}
          </span>
        </div>
      )}

      {/* Messages */}
      <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <Bot className="h-10 w-10 text-muted-foreground/30" />
            <p className="mt-3 text-sm text-muted-foreground">{t('aiChat.emptyState')}</p>
            <p className="mt-1 text-xs text-muted-foreground/60">
              我可以帮你润色、扩写、讨论写作方向
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex gap-2',
                  msg.role === 'user' ? 'flex-row-reverse' : 'flex-row',
                )}
              >
                <div
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                    msg.role === 'user' ? 'bg-primary/10' : 'bg-muted',
                  )}
                >
                  {msg.role === 'user' ? (
                    <User className="h-4 w-4 text-primary" />
                  ) : (
                    <Bot className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <div
                  className={cn(
                    'max-w-[85%] rounded-xl px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap',
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-background text-foreground',
                  )}
                >
                  {msg.content}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t p-3">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('aiChat.placeholder')}
            rows={2}
            disabled={loading}
            className="flex-1 resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground disabled:opacity-50"
          />
          <div className="flex flex-col gap-1">
            {loading ? (
              <button
                onClick={cancel}
                className="rounded-lg bg-secondary p-2 text-secondary-foreground hover:bg-secondary/80"
                title="停止生成"
              >
                <Square className="h-4 w-4" />
              </button>
            ) : (
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className="rounded-lg bg-primary p-2 text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                title={t('aiChat.send')}
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
}
