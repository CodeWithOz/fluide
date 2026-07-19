import type { FeedbackResponse } from '../types';

export class GrammarCheckError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'GrammarCheckError';
  }
}

export async function checkSentenceIntegration(
  chunk: string,
  sentence: string
): Promise<FeedbackResponse> {
  const res = await fetch('/api/grammar-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ chunk, sentence }),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    const code = body.error ?? 'REQUEST_FAILED';
    if (
      code === 'NO_API_KEY_SESSION' ||
      code === 'INVALID_API_KEY_SESSION' ||
      code === 'UPSTREAM_AUTH_FAILED'
    ) {
      throw new GrammarCheckError(body.message ?? 'API key required', code);
    }
    throw new GrammarCheckError(body.message ?? 'Grammar check failed', code);
  }

  return res.json() as Promise<FeedbackResponse>;
}
