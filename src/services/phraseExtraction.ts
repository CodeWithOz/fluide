import type { ThemeKey } from '../types';

export interface ExtractedPhrase {
  id: string;
  text: string;
  translation: string;
  phonetic: string;
  theme: ThemeKey;
}

export class PhraseExtractionError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'PhraseExtractionError';
  }
}

export async function extractPhrases(frenchText: string): Promise<ExtractedPhrase[]> {
  const res = await fetch('/api/extract-phrases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ frenchText }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    const code = body.error ?? 'REQUEST_FAILED';
    if (
      code === 'NO_API_KEY_SESSION' ||
      code === 'INVALID_API_KEY_SESSION' ||
      code === 'UPSTREAM_AUTH_FAILED'
    ) {
      throw new PhraseExtractionError(body.message ?? 'API key required', code);
    }
    throw new PhraseExtractionError(body.message ?? 'Phrase extraction failed', code);
  }

  const data = (await res.json()) as { phrases: ExtractedPhrase[] };
  return data.phrases;
}
