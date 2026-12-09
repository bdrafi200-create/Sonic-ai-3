const PREFIX = 'sonic.v1.';

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (err) {
    console.warn('[storage] write failed for', key, err);
  }
}

export function removeKey(key: string): void {
  try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ }
}

export function listKeys(): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) out.push(k.slice(PREFIX.length));
    }
  } catch { /* ignore */ }
  return out;
}

export function exportSnapshot(): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {};
  for (const key of listKeys()) snapshot[key] = readJson(key, null);
  return { app: 'sonic-ai', version: 1, exportedAt: new Date().toISOString(), data: snapshot };
}

export function importSnapshot(payload: unknown): number {
  const obj = payload as { data?: Record<string, unknown> };
  if (!obj || typeof obj !== 'object' || !obj.data) throw new Error('Invalid backup file: missing "data" object');
  let count = 0;
  for (const [key, value] of Object.entries(obj.data)) {
    writeJson(key, value);
    count += 1;
  }
  return count;
}

export function clearAll(): void {
  for (const key of listKeys()) removeKey(key);
}
