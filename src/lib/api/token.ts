import { createStore } from './store';

const TOKEN_KEY = 'scouted-github-token';

function readStored(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export const tokenStore = createStore<string | null>(readStored());

/**
 * Saves the token for this tab only, or on this device when `remember` is true.
 * Never put the token in a URL, an export or a log.
 */
export function setToken(token: string, remember: boolean): void {
  const value = token.trim();
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, value);
  } catch {
    // Storage blocked: the token still works until the page closes.
  }
  tokenStore.set(value);
}

export function clearToken(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Nothing stored.
  }
  tokenStore.set(null);
}

export function isTokenRemembered(): boolean {
  try {
    return localStorage.getItem(TOKEN_KEY) !== null;
  } catch {
    return false;
  }
}

/** A short fingerprint, so cached ETags are only reused with the token that produced them. */
export async function tokenFingerprint(token: string | null): Promise<string> {
  if (!token) return 'anon';
  if (!globalThis.crypto?.subtle) return `len${token.length}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest).slice(0, 8), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
