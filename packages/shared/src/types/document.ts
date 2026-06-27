// ============================
// Tiptap 文档内容结构
// ============================

/** Tiptap 文档根节点 */
export interface DocContent {
  type: 'doc'
  content: BlockNode[]
}

/** 块级节点联合类型 */
export type BlockNode =
  | ParagraphNode
  | HeadingNode
  | BulletListNode
  | OrderedListNode
  | BlockquoteNode
  | CodeBlockNode
  | ImageNode
  | TaskListNode
  | HorizontalRuleNode

export interface ParagraphNode {
  type: 'paragraph'
  attrs?: { textAlign?: 'left' | 'center' | 'right' }
  content?: InlineNode[]
}

export interface HeadingNode {
  type: 'heading'
  attrs: { level: 1 | 2 | 3 | 4 }
  content: InlineNode[]
}

export interface BulletListNode {
  type: 'bulletList'
  content: ListItemNode[]
}

export interface OrderedListNode {
  type: 'orderedList'
  attrs?: { start?: number }
  content: ListItemNode[]
}

export interface ListItemNode {
  type: 'listItem'
  content: BlockNode[]
}

export interface BlockquoteNode {
  type: 'blockquote'
  content: BlockNode[]
}

export interface CodeBlockNode {
  type: 'codeBlock'
  attrs?: { language?: string }
  content: InlineNode[]
}

export interface ImageNode {
  type: 'image'
  attrs: {
    src: string
    alt?: string
    title?: string
    width?: number
    height?: number
  }
}

export interface TaskListNode {
  type: 'taskList'
  content: TaskItemNode[]
}

export interface TaskItemNode {
  type: 'taskItem'
  attrs: { checked: boolean }
  content: InlineNode[]
}

export interface HorizontalRuleNode {
  type: 'horizontalRule'
}

// ============================
// 内联节点
// ============================

export type InlineNode = TextNode

export interface TextNode {
  type: 'text'
  text: string
  marks?: Mark[]
}

// ============================
// 文本标记（格式）
// ============================

export type Mark =
  | BoldMark
  | ItalicMark
  | UnderlineMark
  | StrikeMark
  | CodeMark
  | LinkMark
  | HighlightMark

export interface BoldMark {
  type: 'bold'
}

export interface ItalicMark {
  type: 'italic'
}

export interface UnderlineMark {
  type: 'underline'
}

export interface StrikeMark {
  type: 'strike'
}

export interface CodeMark {
  type: 'code'
}

export interface LinkMark {
  type: 'link'
  attrs: {
    href: string
    target?: string
    rel?: string
  }
}

export interface HighlightMark {
  type: 'highlight'
  attrs: { color: string }
}
