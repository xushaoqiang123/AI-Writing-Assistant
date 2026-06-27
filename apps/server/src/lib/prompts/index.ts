export { buildPolishPrompt } from './polish.js'
export { buildExpandPrompt } from './expand.js'
export { buildShortenPrompt } from './shorten.js'
export { buildCorrectPrompt } from './correct.js'

import { buildPolishPrompt } from './polish.js'
import { buildExpandPrompt } from './expand.js'
import { buildShortenPrompt } from './shorten.js'
import { buildCorrectPrompt } from './correct.js'

export type AiAction = 'polish' | 'expand' | 'shorten' | 'correct'

export function buildPrompt(action: AiAction, params?: Record<string, string>): string {
  switch (action) {
    case 'polish':
      return buildPolishPrompt({ tone: (params?.tone as 'formal' | 'casual' | 'humorous' | 'academic') ?? 'formal' })
    case 'expand':
      return buildExpandPrompt()
    case 'shorten':
      return buildShortenPrompt()
    case 'correct':
      return buildCorrectPrompt()
  }
}
