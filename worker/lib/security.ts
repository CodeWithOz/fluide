export function isJsonContentType(request: Request): boolean {
  const contentType = request.headers.get('Content-Type') ?? '';
  return contentType.includes('application/json');
}

function isLocalhostHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function originsMatchForRequest(origin: string, requestUrl: string): boolean {
  const requestOrigin = new URL(requestUrl).origin;
  if (origin === requestOrigin) return true;

  // Vite dev server proxies /api to wrangler on a different port; Origin stays on :5173.
  const originHost = new URL(origin).hostname;
  const requestHost = new URL(requestOrigin).hostname;
  return isLocalhostHostname(originHost) && isLocalhostHostname(requestHost);
}

export function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) {
    const referer = request.headers.get('Referer');
    if (!referer) return true;
    try {
      const refererOrigin = new URL(referer).origin;
      return originsMatchForRequest(refererOrigin, request.url);
    } catch {
      return false;
    }
  }

  try {
    return originsMatchForRequest(origin, request.url);
  } catch {
    return false;
  }
}

export function rejectIfInvalidOrigin(request: Request): Response | null {
  if (!isAllowedOrigin(request)) {
    return new Response(JSON.stringify({ error: 'FORBIDDEN' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return null;
}

export function rejectIfInvalidStateChange(request: Request): Response | null {
  const originRejected = rejectIfInvalidOrigin(request);
  if (originRejected) return originRejected;

  if (!isJsonContentType(request)) {
    return new Response(JSON.stringify({ error: 'UNSUPPORTED_MEDIA_TYPE' }), {
      status: 415,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return null;
}
