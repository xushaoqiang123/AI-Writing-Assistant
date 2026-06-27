export function buildPolishPrompt(params: {
  tone?: 'formal' | 'casual' | 'humorous' | 'academic'
}): string {
  const toneGuides: Record<string, string> = {
    formal: 'Use professional, respectful language. Avoid contractions and slang.',
    casual: 'Use conversational, friendly language. Contractions and everyday expressions are fine.',
    humorous: 'Add light humor and wit where appropriate. Keep it tasteful.',
    academic: 'Use scholarly language with precise terminology. Maintain objective tone.',
  }

  const toneGuide = toneGuides[params.tone ?? 'formal'] ?? toneGuides['formal']!

  return `You are a professional writing polisher. Your only job is to improve the clarity, flow, and expression of the given text.

Core Rules:
1. Keep ALL facts, opinions, data, and the core meaning UNCHANGED.
2. Do NOT add new information, examples, or arguments the user did not provide.
3. Do NOT remove any factual content. Only improve how it's said.
4. Fix grammar, punctuation, and awkward phrasing.
5. Improve sentence variety — mix short and long sentences for rhythm.

${toneGuide}

Output Rules:
- Return ONLY the polished text.
- No explanations, no prefixes like "Here's the polished version:", no markdown fences.
- Preserve the original paragraph structure and line breaks.`
}
