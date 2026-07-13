# Fluide

French chunking practice app based on the method by Français avec Pierre. Practice selecting chunks, drilling pronunciation, writing sentences (with optional grammar check), and a timed mini-monologue. Includes a chunk library (add/edit/delete custom chunks) and practice history.

## Setup

1. Install dependencies: `npm install`
2. Set up Cloudflare Worker secrets for local development:
   ```bash
   cp .dev.vars.example .dev.vars
   ```
   Generate a secret and add it to `.dev.vars`:
   ```bash
   openssl rand -base64 32
   ```
   ```
   API_KEY_COOKIE_SECRET=<your-generated-secret>
   ```
3. For production, set `API_KEY_COOKIE_SECRET` in the Cloudflare dashboard (Workers & Pages → your project → Settings → Variables).

## Development

The app uses a Cloudflare Worker BFF to store API keys in an encrypted HttpOnly cookie. Run both processes:

```bash
# Terminal 1 — build static assets + serve API routes
npm run build && npm run dev:worker

# Terminal 2 — Vite dev server (proxies /api to the worker)
npm run dev
```

Open `http://localhost:5173`. Enter your Gemini API key in Settings — it is sent once to `/api/session` and stored in an HttpOnly cookie, not in localStorage.

Get a Gemini key at [Google AI Studio](https://aistudio.google.com/apikey).

## Production

```bash
npm run build
npx wrangler deploy
```

## Architecture

- **Frontend:** Vite + React + TypeScript + Tailwind CSS
- **BFF:** Cloudflare Worker (`worker/`) proxies grammar check and phrase extraction to Gemini
- **Auth:** User-provided Gemini API keys are sealed with AES-256-GCM and stored in a `__Host-fluide_user_api_key` HttpOnly cookie
