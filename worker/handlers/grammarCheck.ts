import type { Env } from '../env';
import { jsonResponse } from '../lib/cookies';
import {
  buildGrammarCheckPrompt,
  generateJsonContent,
  GRAMMAR_CHECK_SCHEMA,
  UpstreamAuthError,
} from '../lib/gemini';
import { requireSession, sessionCookies } from '../lib/session';
import { rejectIfInvalidStateChange } from '../lib/security';

interface GrammarCheckBody {
  chunk?: string;
  sentence?: string;
}

export async function handleGrammarCheck(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rejected = rejectIfInvalidStateChange(request);
  if (rejected) return rejected;

  const sessionOrResponse = await requireSession(request, env);
  if (sessionOrResponse instanceof Response) return sessionOrResponse;

  let body: GrammarCheckBody;
  try {
    body = (await request.json()) as GrammarCheckBody;
  } catch {
    return jsonResponse({ error: 'INVALID_REQUEST' }, { status: 400 });
  }

  const chunk = body.chunk?.trim();
  const sentence = body.sentence?.trim();
  if (!chunk || !sentence) {
    return jsonResponse({ error: 'INVALID_REQUEST' }, { status: 400 });
  }

  try {
    const text = await generateJsonContent({
      apiKey: sessionOrResponse.payload.apiKey,
      contents: buildGrammarCheckPrompt(chunk, sentence),
      responseSchema: GRAMMAR_CHECK_SCHEMA,
    });

    const result = JSON.parse(text) as {
      isCorrect: boolean;
      correction?: string;
      explanation: string;
    };

    return jsonResponse(result, { cookies: sessionCookies(sessionOrResponse) });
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
