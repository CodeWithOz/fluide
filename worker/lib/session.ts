import type { Env } from '../env';
import { buildClearSessionCookie, buildSessionCookie, getCookieValue, jsonResponse } from './cookies';
import { COOKIE_NAME } from './constants';
import { sealSession, unsealSession } from './crypto';
import type { SealedSessionPayload } from './constants';

export interface SessionResult {
  payload: SealedSessionPayload;
  sealed: string;
  resealed?: string;
}

export type SessionReadResult =
  | { kind: 'valid'; session: SessionResult }
  | { kind: 'missing' }
  | { kind: 'invalid' };

export async function readSession(request: Request, env: Env): Promise<SessionReadResult> {
  const sealed = getCookieValue(request, COOKIE_NAME);
  if (!sealed) return { kind: 'missing' };

  const result = await unsealSession(sealed, env);
  if (!result) return { kind: 'invalid' };

  return {
    kind: 'valid',
    session: {
      payload: result.payload,
      sealed: result.resealed ?? sealed,
      resealed: result.resealed,
    },
  };
}

export function sessionCookies(session: SessionResult): string[] {
  return [buildSessionCookie(session.sealed)];
}

export function unauthorizedNoSession(): Response {
  return jsonResponse({ error: 'NO_API_KEY_SESSION' }, { status: 401 });
}

export function unauthorizedInvalidSession(): Response {
  return jsonResponse(
    { error: 'INVALID_API_KEY_SESSION' },
    { status: 401, cookies: [buildClearSessionCookie()] }
  );
}

export async function requireSession(request: Request, env: Env): Promise<SessionResult | Response> {
  const read = await readSession(request, env);
  switch (read.kind) {
    case 'missing':
      return unauthorizedNoSession();
    case 'invalid':
      return unauthorizedInvalidSession();
    case 'valid':
      return read.session;
    default: {
      const _exhaustive: never = read;
      return _exhaustive;
    }
  }
}

export async function createSession(
  apiKey: string,
  env: Env
): Promise<{ sealed: string; payload: SealedSessionPayload }> {
  const payload: SealedSessionPayload = {
    v: 1,
    provider: 'gemini',
    apiKey: apiKey.trim(),
    createdAt: Math.floor(Date.now() / 1000),
  };
  const sealed = await sealSession(payload, env);
  return { sealed, payload };
}
