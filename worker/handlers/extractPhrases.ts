import type { Env } from '../env';
import { jsonResponse } from '../lib/cookies';
import {
  buildExtractPhrasesPrompt,
  EXTRACT_PHRASES_SCHEMA,
  generateJsonContent,
  UpstreamAuthError,
} from '../lib/gemini';
import { requireSession, sessionCookies } from '../lib/session';
import { rejectIfInvalidStateChange } from '../lib/security';

interface ExtractPhrasesBody {
  frenchText?: string;
}

const VALID_THEMES = new Set([
  'Opinions',
  'Desires & Intentions',
  'Obligations',
  'Difficulties',
  'Interaction',
]);

export async function handleExtractPhrases(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rejected = rejectIfInvalidStateChange(request);
  if (rejected) return rejected;

  const sessionOrResponse = await requireSession(request, env);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;

  let body: ExtractPhrasesBody;
  try {
    body = (await request.json()) as ExtractPhrasesBody;
  } catch {
    return jsonResponse({ error: 'INVALID_REQUEST' }, { status: 400 });
  }

  const frenchText = body.frenchText?.trim();
  if (!frenchText) {
    return jsonResponse({ error: 'INVALID_REQUEST' }, { status: 400 });
  }

  try {
    const text = await generateJsonContent({
      apiKey: sessionOrResponse.payload.apiKey,
      contents: buildExtractPhrasesPrompt(frenchText),
      responseSchema: EXTRACT_PHRASES_SCHEMA,
    });

    const parsed = JSON.parse(text) as {
      phrases: { text: string; translation: string; phonetic: string; theme: string }[];
    };

    const phrases = parsed.phrases
      .filter((p) => VALID_THEMES.has(p.theme))
      .map((p) => ({
        id: `extract-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        text: p.text,
        translation: p.translation,
        phonetic: p.phonetic,
        theme: p.theme,
      }));

    return jsonResponse({ phrases }, { cookies: sessionCookies(sessionOrResponse) });
  } catch (error) {
    if (error instanceof UpstreamAuthError) {
      return jsonResponse(
        {
          error: 'UPSTREAM_AUTH_FAILED',
          message: 'The configured API key was rejected by the provider. Please update your key.',
        },
        { status: 401 }
      );
    }
    return jsonResponse({ error: 'UPSTREAM_ERROR' }, { status: 502 });
  }
}
