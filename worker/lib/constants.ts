export const COOKIE_NAME = '__Host-fluide_user_api_key';
export const COOKIE_MAX_AGE_SECONDS = 34_560_000; // 400 days
export const GEMINI_MODEL = 'gemini-3.1-flash-lite';
export const GEMINI_API_BASE =
  'https://generativelanguage.googleapis.com/v1beta';
export const GEMINI_FETCH_TIMEOUT_MS = 30_000;

export type ApiProvider = 'gemini';

export interface SealedSessionPayload {
  v: 1;
  provider: ApiProvider;
  apiKey: string;
  createdAt: number;
}
