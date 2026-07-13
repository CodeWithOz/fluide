/**
 * Session API client for BFF-managed API keys.
 * Keys are stored in an HttpOnly cookie — never in localStorage or client state.
 */

export interface SessionStatus {
  hasApiKey: boolean;
  provider?: string;
  createdAt?: number;
}

export class ApiKeySessionError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'ApiKeySessionError';
  }
}

async function parseErrorResponse(res: Response): Promise<never> {
  let code = 'REQUEST_FAILED';
  try {
    const body = (await res.json()) as { error?: string; message?: string };
    code = body.error ?? code;
    throw new ApiKeySessionError(body.message ?? 'Request failed', code);
  } catch (err) {
    if (err instanceof ApiKeySessionError) throw err;
    throw new ApiKeySessionError('Request failed', code);
  }
}

export async function saveApiKey(apiKey: string): Promise<void> {
  const res = await fetch('/api/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify({ provider: 'gemini', apiKey }),
  });

  if (!res.ok) await parseErrorResponse(res);
}

export async function revokeApiKey(): Promise<void> {
  const res = await fetch('/api/revoke', {
    method: 'POST',
    credentials: 'same-origin',
  });

  if (!res.ok) await parseErrorResponse(res);
}

export async function getSessionStatus(): Promise<SessionStatus> {
  const res = await fetch('/api/session/status', {
    method: 'GET',
    credentials: 'same-origin',
  });

  if (!res.ok) await parseErrorResponse(res);
  return res.json() as Promise<SessionStatus>;
}

/** Remove legacy localStorage key from before BFF migration. */
export function clearLegacyApiKeyStorage(): void {
  try {
    localStorage.removeItem('fluide_api_key_gemini');
  } catch {
    // ignore
  }
}
