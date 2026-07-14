## Learned User Preferences

- Prefer concise API-key status copy; avoid technical storage jargon (HttpOnly/XSS/HTTPS) in the UI. Configured: "Your key has been encrypted and stored."; unset: "Your key will be encrypted, stored, and scoped to this browser profile."; replacing: "Provide a new key to replace the existing one."
- Do not paste Gemini or other API keys into chat; load them from local env files (`.env` / `.dev.vars`) for testing.
- For local Network debugging of API failures, use the user Chrome DevTools MCP (Network tab), not only cursor-ide-browser.
- When applying code-review findings: verify each against current code, fix only still-valid issues, skip the rest with a brief reason, and keep changes minimal.
- Prefer previewing Cloudflare production strategy via a feature branch and PR (Workers Builds previews) before merging to main.
- After debug sessions, remove temporary instrumentation once the issue is fixed.

## Learned Workspace Facts

- Fluide is a French chunking practice SPA with a Cloudflare Worker BFF; user Gemini API keys are sealed in an encrypted HttpOnly cookie, not stored in localStorage.
- Local development requires both Vite (`npm run dev` on 5173) and the worker (`npm run build && npm run dev:worker` on 8787); Vite proxies `/api` to the worker. `API_KEY_COOKIE_SECRET` must be set in `.dev.vars`.
- Browser Origin is `localhost:5173` while the worker origin is `localhost:8787`, so origin/CSRF checks must allow cross-port localhost in development.
- The worker uses Gemini model `gemini-3.1-flash-lite` (`GEMINI_MODEL` in `worker/lib/constants.ts`); `gemini-2.5-flash` is rejected for new API users.
- Production is a Cloudflare Worker with static assets (not Pages): `npm run deploy` / Workers Builds on `main`, previews via `deploy:preview` / versions upload. Secrets such as `API_KEY_COOKIE_SECRET` are shared across production and preview versions of the same worker.
- BFF routes include `/api/session`, `/api/revoke`, `/api/session/status`, `/api/grammar-check`, and `/api/extract-phrases`.
