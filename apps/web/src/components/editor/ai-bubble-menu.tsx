'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import type { Editor } from '@tiptap/react'
import { Sparkles, Pencil, Expand, Shrink, CheckCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

type AiAction = 'polish' | 'expand' | 'shorten' | 'correct'

interface AiBubbleMenuProps {
  editor: Editor | null
  onAction: (action: AiAction) => void
  isProcessing: boolean
  actionLabel: string
}

const actions: {
  id: AiAction
  label: string
  icon: typeof Sparkles
}[] = [
  { id: 'polish', label: '润色', icon: Sparkles },
  { id: 'expand', label: '扩写', icon: Expand },
  { id: 'shorten', label: '缩写', icon: Shrink },
  { id: 'correct', label: '纠错', icon: CheckCircle },
]

export function AiBubbleMenu({ editor, onAction, isProcessing, actionLabel }: AiBubbleMenuProps) {
  const [show, setShow] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const menuRef = useRef<HTMLDivElement>(null)

  const updatePosition = useCallback(() => {
    if (!editor) return

    const { from, to, empty } = editor.state.selection
    if (empty || from === to) {
      setShow(false)
      return
    }

    // 获取选区在视口中的位置
    const view = editor.view
    const start = view.coordsAtPos(from)
    const end = view.coordsAtPos(to)

    // 弹出层放在选区上方中间
    const x = (start.left + end.right) / 2
    const y = Math.min(start.top, end.top) - 12

    setPosition({ x, y })
    setShow(true)
  }, [editor])

  useEffect(() => {
    if (!editor) return

    editor.on('selectionUpdate', updatePosition)
    editor.on('blur', () => {
      // 延迟隐藏，让点击事件有机会触发
      setTimeout(() => setShow(false), 200)
    })

    return () => {
      editor.off('selectionUpdate', updatePosition)
    }
  }, [editor, updatePosition])

  if (!show || !editor) return null

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: `${position.x}px`,
        top: `${position.y}px`,
        transform: 'translate(-50%, -100%)',
        zIndex: 50,
      }}
      className="flex items-center gap-0.5 rounded-lg border bg-background p-1 shadow-lg"
    >
      {isProcessing ? (
        <div className="flex items-center gap-2 px-3 py-1.5">
          <Pencil className="h-4 w-4 animate-pulse text-primary" />
          <span className="text-sm text-muted-foreground">{actionLabel}</span>
        </div>
      ) : (
        actions.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onMouseDown={(e) => {
              e.preventDefault() // 阻止 blur 先触发
              onAction(id)
            }}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors',
              'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))
      )}
    </div>
  )
}
