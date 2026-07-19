import { GEMINI_API_BASE, GEMINI_FETCH_TIMEOUT_MS, GEMINI_MODEL } from './constants';

interface GeminiSchema {
  type: string;
  properties?: Record<string, GeminiSchema>;
  items?: GeminiSchema;
  required?: string[];
}

interface GenerateContentOptions {
  apiKey: string;
  contents: string;
  responseSchema: GeminiSchema;
}

interface GeminiErrorDetail {
  '@type'?: string;
  reason?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: GeminiErrorDetail[];
  };
}

function isGeminiAuthFailure(response: Response, data: GeminiResponse): boolean {
  if (response.status === 401 || response.status === 403) return true;

  const status = data.error?.status ?? '';
  if (status === 'UNAUTHENTICATED' || status === 'PERMISSION_DENIED') return true;

  const message = data.error?.message ?? '';
  if (/api key/i.test(message) && /not valid|invalid/i.test(message)) return true;

  return (
    data.error?.details?.some(
      (detail) => detail.reason === 'API_KEY_INVALID' || detail.reason === 'API_KEY_SERVICE_BLOCKED'
    ) ?? false
  );
}

export async function generateJsonContent({
  apiKey,
  contents,
  responseSchema,
}: GenerateContentOptions): Promise<string> {
  const url = `${GEMINI_API_BASE}/models/${GEMINI_MODEL}:generateContent`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_FETCH_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: contents }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema,
        },
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }

  const data = (await response.json()) as GeminiResponse;

  if (!response.ok) {
    if (isGeminiAuthFailure(response, data)) {
      throw new UpstreamAuthError();
    }
    throw new Error(data.error?.message ?? 'Gemini request failed');
  }

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('No response from AI');
  return text;
}

export class UpstreamAuthError extends Error {
  constructor() {
    super('Upstream auth failed');
    this.name = 'UpstreamAuthError';
  }
}

export const GRAMMAR_CHECK_SCHEMA: GeminiSchema = {
  type: 'OBJECT',
  properties: {
    isCorrect: { type: 'BOOLEAN' },
    correction: { type: 'STRING' },
    explanation: { type: 'STRING' },
  },
  required: ['isCorrect', 'explanation'],
};

export const EXTRACT_PHRASES_SCHEMA: GeminiSchema = {
  type: 'OBJECT',
  properties: {
    phrases: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          text: { type: 'STRING' },
          translation: { type: 'STRING' },
          phonetic: { type: 'STRING' },
          theme: { type: 'STRING' },
        },
        required: ['text', 'translation', 'phonetic', 'theme'],
      },
    },
  },
  required: ['phrases'],
};

const THEMES_DESCRIPTION = `
- "Opinions": Phrases for expressing opinions, views, and beliefs (e.g. "À mon avis", "Je pense que", "Il me semble que")
- "Desires & Intentions": Phrases for expressing wants, wishes, plans, and intentions (e.g. "J'ai envie de", "J'aimerais bien", "Je compte")
- "Obligations": Phrases for expressing necessity, duty, and obligation (e.g. "Il faut que", "Je dois", "On est obligé de")
- "Difficulties": Phrases for expressing difficulty, struggle, and challenges (e.g. "J'ai du mal à", "Je n'arrive pas à", "C'est difficile de")
- "Interaction": Phrases for interacting in conversation — asking questions, agreeing, disagreeing, reacting (e.g. "Qu'en penses-tu?", "Tu es d'accord?", "Ça dépend")
`.trim();

export function buildGrammarCheckPrompt(chunk: string, sentence: string): string {
  return `The student is learning the French chunk: "${chunk}".
They wrote this sentence using it: "${sentence}".
Check if the grammar is correct and if the chunk is used naturally.
If incorrect, provide the correction.`;
}

export function buildExtractPhrasesPrompt(frenchText: string): string {
  return `You are a French language teaching assistant. Analyze the following French text and extract useful phrases/expressions/chunks that a French learner should practice.

The goal is to find CONVERSATIONAL CHUNKS — groups of words (typically 2-5 words) that are spoken together fluidly in real French speech. These chunks should ideally contain a subject and verb, and often a preposition, forming a reusable sentence starter or transition that leads into what the speaker wants to say.

Good examples of what to extract:
- "Je pense que" (I think that) — subject + verb + conjunction, leads into an opinion
- "J'ai envie de" (I feel like) — subject + verb + preposition, leads into a desire
- "Il faut que" (It's necessary that) — impersonal subject + verb + conjunction
- "Je n'arrive pas à" (I can't manage to) — subject + negated verb + preposition
- "Ça dépend de" (It depends on) — subject + verb + preposition
- "Il me semble que" (It seems to me that) — sentence starter with verb

Complete sentences ARE acceptable if they are common conversational patterns used frequently in daily speech, such as:
- "Je suis d'accord" (I agree)
- "Je vois ce que tu veux dire" (I see what you mean)
- "Ça ne me dérange pas" (It doesn't bother me)

Do NOT extract:
- Single words (e.g. "cependant", "effectivement")
- Simple noun phrases without a verb (e.g. "la situation", "mon avis")
- Long, complex, or highly specific sentences that wouldn't be reused as-is

Every extracted chunk MUST contain at least a verb. Prioritize chunks that serve as sentence starters, conversational transitions, or common speech patterns — the kind of word groups a learner would drill to speak fluidly without hesitation.

Categorize each chunk into one of these themes:
${THEMES_DESCRIPTION}

For each chunk, provide:
- "text": the French chunk exactly as it should be practiced (must include a verb, typically 2-7 words)
- "translation": a natural English translation
- "phonetic": an approximate pronunciation guide for English speakers (use simple phonetic spelling, e.g. "zhuh pawns kuh")
- "theme": one of "Opinions", "Desires & Intentions", "Obligations", "Difficulties", "Interaction"

Extract as many relevant chunks as you can find. Prefer chunks that are reusable in many contexts rather than highly specific to the text.

French text to analyze:
"""
${frenchText}
"""`;
}
