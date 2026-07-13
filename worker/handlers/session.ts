import type { Env } from '../env';
import { buildSessionCookie, jsonResponse } from '../lib/cookies';
import { createSession } from '../lib/session';
import { rejectIfInvalidStateChange } from '../lib/security';

interface SessionRequestBody {
  provider?: string;
  apiKey?: string;
}

function isPlausibleGeminiKey(key: string): boolean {
  const trimmed = key.trim();
  return trimmed.length >= 20 && trimmed.length <= 256;
}

export async function handleSession(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rejected = rejectIfInvalidStateChange(request);
  if (rejected) return rejected;

  let body: SessionRequestBody;
  try {
    body = (await request.json()) as SessionRequestBody;
  } catch {
    return jsonResponse({ error: 'INVALID_REQUEST' }, { status: 400 });
  }

  const apiKey = body.apiKey?.trim();
  if (!apiKey || !isPlausibleGeminiKey(apiKey)) {
    return jsonResponse({ error: 'INVALID_API_KEY' }, { status: 400 });
  }

  if (body.provider && body.provider !== 'gemini') {
    return jsonResponse({ error: 'UNSUPPORTED_PROVIDER' }, { status: 400 });
  }

  const { sealed } = await createSession(apiKey, env);

  return jsonResponse(
    { success: true, hasApiKey: true, provider: 'gemini' },
    { cookies: [buildSessionCookie(sealed)] }
  );
}
