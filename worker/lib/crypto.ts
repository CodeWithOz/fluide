import type { Env } from '../env';
import type { SealedSessionPayload } from './constants';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const base64 = padded + '='.repeat(padLength);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(secret: string): Promise<CryptoKey> {
  if (!secret || !secret.trim()) {
    throw new Error('API_KEY_COOKIE_SECRET is missing or empty');
  }

  let keyMaterial: Uint8Array;
  try {
    const decoded = Uint8Array.from(atob(secret), (c) => c.charCodeAt(0));
    keyMaterial = decoded.length === 32 ? decoded : await sha256(secret);
  } catch {
    keyMaterial = await sha256(secret);
  }

  return crypto.subtle.importKey('raw', keyMaterial, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ]);
}

async function sha256(input: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(input));
  return new Uint8Array(digest);
}

async function sealWithSecret(
  payload: SealedSessionPayload,
  secret: string
): Promise<string> {
  const key = await deriveAesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = encoder.encode(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return `v1.${base64UrlEncode(iv)}.${base64UrlEncode(new Uint8Array(ciphertext))}`;
}

async function unsealWithSecret(
  sealed: string,
  secret: string
): Promise<SealedSessionPayload | null> {
  const parts = sealed.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;

  try {
    const iv = base64UrlDecode(parts[1]);
    const ciphertext = base64UrlDecode(parts[2]);
    const key = await deriveAesKey(secret);
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
    const parsed = JSON.parse(decoder.decode(plaintext)) as SealedSessionPayload;
    if (parsed.v !== 1 || parsed.provider !== 'gemini' || typeof parsed.apiKey !== 'string') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function sealSession(
  payload: SealedSessionPayload,
  env: Env
): Promise<string> {
  return sealWithSecret(payload, env.API_KEY_COOKIE_SECRET);
}

export async function unsealSession(
  sealed: string,
  env: Env
): Promise<{ payload: SealedSessionPayload; resealed?: string } | null> {
  const current = await unsealWithSecret(sealed, env.API_KEY_COOKIE_SECRET);
  if (current) return { payload: current };

  if (env.API_KEY_COOKIE_SECRET_PREVIOUS) {
    const previous = await unsealWithSecret(sealed, env.API_KEY_COOKIE_SECRET_PREVIOUS);
    if (previous) {
      const resealed = await sealSession(previous, env);
      return { payload: previous, resealed };
    }
  }

  return null;
}
