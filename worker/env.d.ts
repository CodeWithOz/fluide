/// <reference types="@cloudflare/workers-types" />

export interface Env {
  ASSETS: Fetcher;
  API_KEY_COOKIE_SECRET: string;
  API_KEY_COOKIE_SECRET_PREVIOUS?: string;
}
