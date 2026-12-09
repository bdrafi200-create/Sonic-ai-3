import { createStore, del, entries, get, set } from 'idb-keyval';

/**
 * Local-first persistence. Everything lives in the user's browser (IndexedDB);
 * no account, no server, no Firebase.
 */
export const stores = {
  memories: createStore('sonic-memories', 'items'),
  conversations: createStore('sonic-conversations', 'items'),
  projects: createStore('sonic-projects', 'items'),
  vault: createStore('sonic-vault', 'items'),
  reminders: createStore('sonic-reminders', 'items'),
};

export async function putRecord<T extends { id: string }>(
  store: ReturnType<typeof createStore>,
  value: T,
): Promise<T> {
  await set(value.id, value, store);
  return value;
}

export async function listRecords<T>(store: ReturnType<typeof createStore>): Promise<T[]> {
  const all = await entries<string, T>(store);
  return all.map(([, value]) => value);
}

export async function getRecord<T>(store: ReturnType<typeof createStore>, id: string): Promise<T | undefined> {
  return get<T>(id, store);
}

export async function deleteRecord(store: ReturnType<typeof createStore>, id: string): Promise<void> {
  await del(id, store);
}

export async function clearStore(store: ReturnType<typeof createStore>): Promise<void> {
  const all = await entries(store);
  await Promise.all(all.map(([key]) => del(key, store)));
}

export function newId(prefix = 'id'): string {
  const random = globalThis.crypto?.randomUUID?.();
  return random ? `${prefix}_${random}` : `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
