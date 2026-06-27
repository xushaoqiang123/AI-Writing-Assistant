'use client'

import type { Editor } from '@tiptap/react'
import {
  Bold, Italic, Underline, Strikethrough, Code,
  Heading1, Heading2, Heading3, List, ListOrdered,
  ListTodo, Quote, Code2, Undo2, Redo2, Minus,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface MenuBarProps {
  editor: Editor | null
}

const tools = [
  {
    group: 'history',
    items: [
      { icon: Undo2, action: 'undo', title: '撤销 (Ctrl+Z)' },
      { icon: Redo2, action: 'redo', title: '重做 (Ctrl+Y)' },
    ],
  },
  {
    group: 'format',
    items: [
      { icon: Bold, action: 'bold', title: '加粗 (Ctrl+B)' },
      { icon: Italic, action: 'italic', title: '斜体 (Ctrl+I)' },
      { icon: Underline, action: 'underline', title: '下划线 (Ctrl+U)' },
      { icon: Strikethrough, action: 'strike', title: '删除线' },
      { icon: Code, action: 'code', title: '行内代码' },
    ],
  },
  {
    group: 'heading',
    items: [
      { icon: Heading1, action: 'heading1', title: '标题 1' },
      { icon: Heading2, action: 'heading2', title: '标题 2' },
      { icon: Heading3, action: 'heading3', title: '标题 3' },
    ],
  },
  {
    group: 'block',
    items: [
      { icon: List, action: 'bulletList', title: '无序列表' },
      { icon: ListOrdered, action: 'orderedList', title: '有序列表' },
      { icon: ListTodo, action: 'taskList', title: '任务列表' },
      { icon: Quote, action: 'blockquote', title: '引用' },
      { icon: Code2, action: 'codeBlock', title: '代码块' },
      { icon: Minus, action: 'horizontalRule', title: '分割线' },
    ],
  },
]

const actionMap: Record<string, { method: string; params?: Record<string, unknown> }> = {
  bold: { method: 'toggleBold' },
  italic: { method: 'toggleItalic' },
  underline: { method: 'toggleUnderline' },
  strike: { method: 'toggleStrike' },
  code: { method: 'toggleCode' },
  heading1: { method: 'toggleHeading', params: { level: 1 } },
  heading2: { method: 'toggleHeading', params: { level: 2 } },
  heading3: { method: 'toggleHeading', params: { level: 3 } },
  bulletList: { method: 'toggleBulletList' },
  orderedList: { method: 'toggleOrderedList' },
  taskList: { method: 'toggleTaskList' },
  blockquote: { method: 'toggleBlockquote' },
  codeBlock: { method: 'toggleCodeBlock' },
  horizontalRule: { method: 'setHorizontalRule' },
  undo: { method: 'undo' },
  redo: { method: 'redo' },
}

export function MenuBar({ editor }: MenuBarProps) {
  if (!editor) return null

  const runAction = (action: string) => {
    const def = actionMap[action]
    if (!def) return

    const chain = editor.chain().focus()
    const method = (chain as Record<string, unknown>)[def.method] as (...args: unknown[]) => unknown

    if (typeof method === 'function') {
      const result = def.params
        ? (method as (p: Record<string, unknown>) => unknown).call(chain, def.params)
        : (method as () => unknown).call(chain)

      ;(result as { run?: () => void })?.run?.()
    }
  }

  const isActive = (action: string) => {
    const def = actionMap[action]
    if (!def) return false

    if (action === 'heading1') return editor.isActive('heading', { level: 1 })
    if (action === 'heading2') return editor.isActive('heading', { level: 2 })
    if (action === 'heading3') return editor.isActive('heading', { level: 3 })

    return editor.isActive(def.method.replace('toggle', '').replace('set', ''),
      def.params as Record<string, unknown> | undefined)
  }

  return (
    <div className="flex items-center gap-0.5 border-b px-3 py-1.5">
      {tools.map((group) => (
        <div key={group.group} className="flex items-center gap-0.5">
          {group.items.map((item) => (
            <button
              key={item.action}
              onClick={() => runAction(item.action)}
              title={item.title}
              className={cn(
                'rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                isActive(item.action) && 'bg-accent text-accent-foreground',
              )}
            >
              <item.icon className="h-4 w-4" />
            </button>
          ))}
          <div className="mx-1 h-5 w-px bg-border last:hidden" />
        </div>
      ))}
    </div>
  )
}
