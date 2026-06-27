import { create } from 'zustand'

interface DocumentContextState {
  /** 当前编辑器文档的纯文本内容（只取前 6000 字） */
  plainText: string
  setPlainText: (text: string) => void
}

export const useDocumentContext = create<DocumentContextState>((set) => ({
  plainText: '',
  setPlainText: (text) => set({ plainText: text.slice(0, 6000) }),
}))
