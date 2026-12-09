import { del, get, set } from 'idb-keyval';
import { stores } from '../db';

/**
 * API key storage.
 *
 * Browser builds cannot reach Android Keystore or an OS keychain, so the key is
 * kept in IndexedDB (or sessionStorage in "this session only" mode) and is only
 * ever read to build a request to the provider's own API origin. It is never
 * logged, never placed in URLs, and never sent to any other host.
 *
 * Native shells (Android/Tauri) can replace this module's implementation with
 * the platform keystore — see docs/NATIVE.md for the documented contract.
 */

const KEY_ID = 'gemini-api-key';
const SESSION_KEY = 'sonic.session-api-key';
const META_KEY = 'sonic.vault-meta';

export type KeyPersistence = 'persistent' | 'session';

interface VaultMeta {
  persistence: KeyPersistence;
  updatedAt: number;
}

export async function getVaultMeta(): Promise<VaultMeta | null> {
  try {
    return (await get<VaultMeta>(META_KEY, stores.vault)) ?? null;
  } catch {
    return null;
  }
}

export async function setApiKey(apiKey: string, persistence: KeyPersistence = 'persistent'): Promise<void> {
  const trimmed = apiKey.trim();
  if (!trimmed) throw new Error('API key is empty.');
  if (persistence === 'session') {
    sessionStorage.setItem(SESSION_KEY, trimmed);
    await del(KEY_ID, stores.vault);
  } else {
    await set(KEY_ID, trimmed, stores.vault);
    sessionStorage.removeItem(SESSION_KEY);
  }
  await set(META_KEY, { persistence, updatedAt: Date.now() } satisfies VaultMeta, stores.vault);
}

export async function getApiKey(): Promise<string | null> {
  const session = sessionStorage.getItem(SESSION_KEY);
  if (session) return session;
  try {
    return (await get<string>(KEY_ID, stores.vault)) ?? null;
  } catch {
    return null;
  }
}

export async function hasApiKey(): Promise<boolean> {
  return Boolean(await getApiKey());
}

export async function clearApiKey(): Promise<void> {
  sessionStorage.removeItem(SESSION_KEY);
  await del(KEY_ID, stores.vault);
  await del(META_KEY, stores.vault);
}

export function maskKey(key: string | null): string {
  if (!key) return 'not set';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}…${key.slice(-4)}`;
}

/** Basic shape check only — the provider is the authority on validity. */
export function looksLikeGeminiKey(key: string): boolean {
  return /^AIza[0-9A-Za-z_-]{20,}$/.test(key.trim()) || key.trim().length >= 20;
}
