import { deleteRecord, listRecords, newId, putRecord, stores } from '../db';
import type { MemoryKind, MemoryRecord } from '../../types';

export async function listMemories(): Promise<MemoryRecord[]> {
  const memories = await listRecords<MemoryRecord>(stores.memories);
  return memories.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

export interface NewMemory {
  text: string;
  kind?: MemoryKind;
  tags?: string[];
  pinned?: boolean;
  source?: string;
}

export async function saveMemory(input: NewMemory): Promise<MemoryRecord> {
  const now = Date.now();
  const memory: MemoryRecord = {
    id: newId('mem'),
    text: input.text.trim(),
    kind: input.kind ?? 'fact',
    tags: input.tags ?? [],
    pinned: input.pinned ?? false,
    source: input.source,
    createdAt: now,
    updatedAt: now,
  };
  return putRecord(stores.memories, memory);
}

export async function updateMemory(id: string, patch: Partial<Omit<MemoryRecord, 'id'>>): Promise<MemoryRecord | null> {
  const existing = (await listRecords<MemoryRecord>(stores.memories)).find((memory) => memory.id === id);
  if (!existing) return null;
  const next = { ...existing, ...patch, updatedAt: Date.now() };
  return putRecord(stores.memories, next);
}

export async function deleteMemory(id: string): Promise<void> {
  await deleteRecord(stores.memories, id);
}

export async function clearMemories(): Promise<void> {
  const all = await listRecords<MemoryRecord>(stores.memories);
  await Promise.all(all.map((memory) => deleteRecord(stores.memories, memory.id)));
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 1);
}

export function scoreMemory(memory: MemoryRecord, query: string): number {
  const queryTokens = new Set(tokenize(query));
  if (queryTokens.size === 0) return memory.pinned ? 1 : 0;
  const haystack = tokenize(`${memory.text} ${memory.tags.join(' ')} ${memory.kind}`);
  let score = 0;
  for (const token of haystack) {
    if (queryTokens.has(token)) score += 1;
  }
  if (memory.pinned) score += 0.5;
  return score;
}

/** Keyword-overlap retrieval — fully local, no embedding service required. */
export function retrieveRelevant(memories: MemoryRecord[], query: string, limit = 5): MemoryRecord[] {
  return memories
    .map((memory) => ({ memory, score: scoreMemory(memory, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.memory);
}

export async function searchMemories(query: string): Promise<MemoryRecord[]> {
  const all = await listMemories();
  if (!query.trim()) return all;
  return all
    .map((memory) => ({ memory, score: scoreMemory(memory, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.memory);
}

export function memoryStats(memories: MemoryRecord[]) {
  return {
    total: memories.length,
    pinned: memories.filter((memory) => memory.pinned).length,
    byKind: memories.reduce<Record<string, number>>((acc, memory) => {
      acc[memory.kind] = (acc[memory.kind] ?? 0) + 1;
      return acc;
    }, {}),
  };
}
