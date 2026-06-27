export type ToneId = 'formal' | 'casual' | 'humorous' | 'academic' | 'enthusiastic' | 'empathetic'

export interface ToneMeta {
  id: ToneId
  label: { 'zh-CN': string; 'en-US': string }
  instruction: string
}

export const TONES: Record<ToneId, ToneMeta> = {
  formal: {
    id: 'formal',
    label: { 'zh-CN': '正式', 'en-US': 'Formal' },
    instruction:
      'Use professional, polished language. Avoid contractions, slang, and colloquialisms. Prefer precise vocabulary.',
  },
  casual: {
    id: 'casual',
    label: { 'zh-CN': '轻松', 'en-US': 'Casual' },
    instruction:
      'Use relaxed, conversational language. Contractions and everyday expressions are welcome. Sound approachable and warm.',
  },
  humorous: {
    id: 'humorous',
    label: { 'zh-CN': '幽默', 'en-US': 'Humorous' },
    instruction:
      'Add a touch of wit and light humor where natural. Keep it tasteful, never offensive or forced.',
  },
  academic: {
    id: 'academic',
    label: { 'zh-CN': '学术', 'en-US': 'Academic' },
    instruction:
      'Use scholarly language with discipline-appropriate terminology. Maintain an objective, analytical tone.',
  },
  enthusiastic: {
    id: 'enthusiastic',
    label: { 'zh-CN': '热情', 'en-US': 'Enthusiastic' },
    instruction:
      'Use energetic, positive language. Express genuine excitement. Exclamation marks okay in moderation.',
  },
  empathetic: {
    id: 'empathetic',
    label: { 'zh-CN': '共情', 'en-US': 'Empathetic' },
    instruction:
      'Use warm, understanding language. Acknowledge feelings and perspectives. Sound supportive and non-judgmental.',
  },
}
