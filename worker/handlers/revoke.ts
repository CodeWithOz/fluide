import type { Env } from '../env';
import { buildClearSessionCookie, jsonResponse } from '../lib/cookies';
import { rejectIfInvalidOrigin } from '../lib/security';

export async function handleRevoke(request: Request, _env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rejected = rejectIfInvalidOrigin(request);
  if (rejected) return rejected;

  return jsonResponse(
    { success: true, hasApiKey: false },
    { cookies: [buildClearSessionCookie()] }
  );
}
