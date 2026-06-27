import type { AiAction } from '../types/api'

export interface AiActionMeta {
  id: AiAction
  label: { 'zh-CN': string; 'en-US': string }
  description?: { 'zh-CN': string; 'en-US': string }
}

export const AI_ACTIONS: Record<AiAction, AiActionMeta> = {
  polish: {
    id: 'polish',
    label: { 'zh-CN': '润色', 'en-US': 'Polish' },
    description: { 'zh-CN': '改善文采和流畅度', 'en-US': 'Improve clarity and flow' },
  },
  expand: {
    id: 'expand',
    label: { 'zh-CN': '扩写', 'en-US': 'Expand' },
    description: { 'zh-CN': '增加细节和论证', 'en-US': 'Add details and reasoning' },
  },
  shorten: {
    id: 'shorten',
    label: { 'zh-CN': '缩写', 'en-US': 'Shorten' },
    description: { 'zh-CN': '精简到核心信息', 'en-US': 'Condense to key points' },
  },
  correct: {
    id: 'correct',
    label: { 'zh-CN': '纠错', 'en-US': 'Correct' },
    description: { 'zh-CN': '修正语法和拼写错误', 'en-US': 'Fix grammar and spelling' },
  },
  translate: {
    id: 'translate',
    label: { 'zh-CN': '翻译', 'en-US': 'Translate' },
    description: { 'zh-CN': '翻译成目标语言', 'en-US': 'Translate to target language' },
  },
  tone: {
    id: 'tone',
    label: { 'zh-CN': '改语气', 'en-US': 'Change Tone' },
    description: { 'zh-CN': '改变文字的语气风格', 'en-US': 'Change the writing tone' },
  },
  continue: {
    id: 'continue',
    label: { 'zh-CN': '续写', 'en-US': 'Continue' },
    description: { 'zh-CN': '从光标处自动续写', 'en-US': 'Continue writing from cursor' },
  },
}
