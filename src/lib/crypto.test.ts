// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { decryptSecret, encryptSecret, maskSecret } from './crypto';

beforeAll(() => {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, value); },
      removeItem: (key: string) => { store.delete(key); },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() { return store.size; },
    },
  });
});

describe('secret encryption', () => {
  it('round-trips a key without storing plaintext', async () => {
    const plain = 'AIzaSyExampleKeyValue1234567890';
    const encrypted = await encryptSecret(plain);
    expect(encrypted).not.toContain(plain);
    expect(encrypted.startsWith('v1.')).toBe(true);
    expect(await decryptSecret(encrypted)).toBe(plain);
  });

  it('produces a different ciphertext each time', async () => {
    const a = await encryptSecret('same-value');
    const b = await encryptSecret('same-value');
    expect(a).not.toBe(b);
  });

  it('rejects a tampered payload', async () => {
    const encrypted = await encryptSecret('secret');
    const parts = encrypted.split('.');
    await expect(decryptSecret(`v1.${parts[1]}.AAAA${parts[2].slice(4)}`)).rejects.toBeTruthy();
  });

  it('masks a key for display', () => {
    expect(maskSecret('AIzaSyExampleKeyValue')).toBe('AIza' + '•'.repeat(10) + 'alue');
    expect(maskSecret('short')).toBe('•••••');
  });
});
