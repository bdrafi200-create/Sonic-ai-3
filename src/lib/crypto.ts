/**
 * Local secret protection for the web build.
 *
 * The API key never leaves this device in plaintext: it is encrypted with
 * AES-256-GCM before being written to localStorage. The device key itself is
 * generated locally and kept in the browser profile.
 *
 * Honest limitation: a browser has no OS keychain, so this protects against
 * casual inspection of localStorage and against keys appearing in exports or
 * logs — it is not equivalent to Android Keystore / DPAPI. The Android build
 * uses Keystore, and the desktop companion uses the OS keychain.
 */
const DEVICE_KEY_STORAGE = 'sonic.v1.deviceKey';
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toB64(bytes: Uint8Array): string {
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s);
}

function fromB64(value: string): Uint8Array {
  const bin = atob(value);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

async function getDeviceKey(): Promise<CryptoKey> {
  if (!('crypto' in globalThis) || !crypto.subtle) throw new Error('WebCrypto unavailable');
  const existing = localStorage.getItem(DEVICE_KEY_STORAGE);
  if (existing) {
    return crypto.subtle.importKey('raw', fromB64(existing) as unknown as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  localStorage.setItem(DEVICE_KEY_STORAGE, toB64(raw));
  return key;
}

export async function encryptSecret(plain: string): Promise<string> {
  const key = await getDeviceKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as unknown as BufferSource }, key, encoder.encode(plain));
  return `v1.${toB64(iv)}.${toB64(new Uint8Array(cipher))}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const [version, ivB64, dataB64] = payload.split('.');
  if (version !== 'v1' || !ivB64 || !dataB64) throw new Error('Unsupported secret format');
  const key = await getDeviceKey();
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(ivB64) as unknown as BufferSource },
    key,
    fromB64(dataB64) as unknown as BufferSource,
  );
  return decoder.decode(plain);
}

export function maskSecret(value: string): string {
  if (!value) return '';
  if (value.length <= 8) return '•'.repeat(value.length);
  return `${value.slice(0, 4)}${'•'.repeat(10)}${value.slice(-4)}`;
}
