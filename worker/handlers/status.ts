import type { Env } from '../env';
import { buildClearSessionCookie, buildSessionCookie, jsonResponse } from '../lib/cookies';
import { readSession } from '../lib/session';

export async function handleSessionStatus(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const result = await readSession(request, env);

  if (result.kind === 'missing') {
    return jsonResponse({ hasApiKey: false });
  }

  if (result.kind === 'invalid') {
    return jsonResponse(
      { hasApiKey: false },
      { cookies: [buildClearSessionCookie()] }
    );
  }

  const responseCookies = result.session.resealed
    ? [buildSessionCookie(result.session.sealed)]
    : undefined;

  return jsonResponse(
    {
      hasApiKey: true,
      provider: result.session.payload.provider,
      createdAt: result.session.payload.createdAt,
    },
    { cookies: responseCookies }
  );
}
