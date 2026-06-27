'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import { getEditorExtensions } from './extensions'
import { MenuBar } from './menu-bar'
import { AiBubbleMenu } from './ai-bubble-menu'
import { useAiInline } from '@/hooks/use-ai-inline'
import { useDocumentContext } from '@/stores/document-context-store'

interface EditorViewProps {
  content?: object
  placeholder?: string
  onUpdate?: (json: object, html: string) => void
}

export function EditorView({
  content,
  placeholder = '开始写作，或输入 / 打开命令面板...',
  onUpdate,
}: EditorViewProps) {
  const setPlainText = useDocumentContext((s) => s.setPlainText)

  const editor = useEditor({
    extensions: getEditorExtensions(placeholder),
    content: content as never,
    editorProps: {
      attributes: {
        class:
          'tiptap prose prose-sm max-w-none focus:outline-none min-h-[500px] px-8 py-6',
      },
    },
    onUpdate: ({ editor }) => {
      const json = editor.getJSON()
      const html = editor.getHTML()
      onUpdate?.(json, html)

      // 提取纯文本传递给 AI 对话上下文
      const text = editor.state.doc.textBetween(0, editor.state.doc.content.size, '\n')
      setPlainText(text)
    },
    immediatelyRender: false,
  })

  const { executeAction, isProcessing, actionLabel } = useAiInline(editor)

  return (
    <div className="flex h-full flex-col">
      <MenuBar editor={editor} />

      {/* AI 内联操作浮出菜单 — 选中文字后出现 */}
      <AiBubbleMenu
        editor={editor}
        onAction={executeAction}
        isProcessing={isProcessing}
        actionLabel={actionLabel}
      />

      <div className="flex-1 overflow-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
