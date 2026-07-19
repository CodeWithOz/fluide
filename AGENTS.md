# Contributor guidance

## Architecture

Fluide is a French chunking practice SPA backed by a Cloudflare Worker BFF. User Gemini API keys are sealed in an encrypted HttpOnly cookie (not stored in localStorage).

BFF routes: `/api/session`, `/api/revoke`, `/api/session/status`, `/api/grammar-check`, `/api/extract-phrases`.

## Local development

Run both processes:

1. Worker: `npm run build && npm run dev:worker` (port 8787)
2. Vite: `npm run dev` (port 5173; proxies `/api` to the worker)

Set `API_KEY_COOKIE_SECRET` in `.dev.vars` (see `.dev.vars.example`).

### CSRF / origin checks

In development, the browser Origin is `http://localhost:5173` while the worker serves on another localhost port. Origin validation allows an exact same-origin match for all requests, plus a development exception only when Origin is exactly `http://localhost:5173` against a localhost worker request. See `worker/lib/security.ts`.

## Gemini model

The worker calls Gemini using `GEMINI_MODEL` in `worker/lib/constants.ts` (currently `gemini-3.1-flash-lite`).

## Production

Deploy as a Cloudflare Worker with static assets (not Pages): `npm run deploy` / Workers Builds on `main`; previews via `deploy:preview` / versions upload. Secrets such as `API_KEY_COOKIE_SECRET` are shared across production and preview versions of the same worker.
