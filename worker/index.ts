import type { Env } from './env';
import { handleExtractPhrases } from './handlers/extractPhrases';
import { handleGrammarCheck } from './handlers/grammarCheck';
import { handleRevoke } from './handlers/revoke';
import { handleSession } from './handlers/session';
import { handleSessionStatus } from './handlers/status';
import { jsonResponse } from './lib/cookies';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url);

      if (url.pathname === '/api/session' && request.method === 'POST') {
        return handleSession(request, env);
      }

      if (url.pathname === '/api/revoke' && request.method === 'POST') {
        return handleRevoke(request, env);
      }

      if (url.pathname === '/api/session/status' && request.method === 'GET') {
        return handleSessionStatus(request, env);
      }

      if (url.pathname === '/api/grammar-check' && request.method === 'POST') {
        return handleGrammarCheck(request, env);
      }

      if (url.pathname === '/api/extract-phrases' && request.method === 'POST') {
        return handleExtractPhrases(request, env);
      }

      return env.ASSETS.fetch(request);
    } catch {
      return jsonResponse({ error: 'INTERNAL_ERROR' }, { status: 500 });
    }
  },
};
