import type { MemoryCategory, MemoryEntry } from './types';
import { newId } from './util';

export const MEMORY_CATEGORIES: { id: MemoryCategory; label: string }[] = [
  { id: 'preference', label: 'Preferences' },
  { id: 'personal', label: 'Personal' },
  { id: 'conversation', label: 'Conversations' },
  { id: 'project', label: 'Projects' },
  { id: 'task', label: 'Tasks' },
  { id: 'instruction', label: 'Instructions' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'note', label: 'Notes' },
];

export function createMemory(input: {
  title: string;
  content: string;
  category?: MemoryCategory;
  source?: string;
}): MemoryEntry {
  const now = Date.now();
  return {
    id: newId('mem'),
    category: input.category ?? 'note',
    title: input.title.trim().slice(0, 120) || input.content.trim().slice(0, 60),
    content: input.content.trim(),
    createdAt: now,
    updatedAt: now,
    source: input.source ?? 'manual',
  };
}

export function searchMemories(list: MemoryEntry[], query: string): MemoryEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  const terms = q.split(/\s+/).filter(Boolean);
  return list
    .map((entry) => {
      const haystack = `${entry.title} ${entry.content} ${entry.category}`.toLowerCase();
      let score = 0;
      for (const term of terms) if (haystack.includes(term)) score += 1;
      return { entry, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || b.entry.updatedAt - a.entry.updatedAt)
    .map((r) => r.entry);
}

/** Compact memory digest handed to the model as approved context. */
export function memoryContext(list: MemoryEntry[], query: string, limit = 6): string {
  if (!list.length) return '';
  const relevant = searchMemories(list, query).slice(0, limit);
  return relevant.map((m) => `- [${m.category}] ${m.title}: ${m.content.slice(0, 300)}`).join('\n');
}

export function exportMemories(list: MemoryEntry[]): string {
  return JSON.stringify({ app: 'sonic-ai', kind: 'memory', exportedAt: new Date().toISOString(), memories: list }, null, 2);
}

export function importMemories(payload: unknown): MemoryEntry[] {
  const obj = payload as { memories?: MemoryEntry[] };
  if (!obj || !Array.isArray(obj.memories)) throw new Error('Not a SONIC memory export file');
  return obj.memories
    .filter((m) => m && typeof m.content === 'string')
    .map((m) => ({
      id: m.id ?? newId('mem'),
      category: (MEMORY_CATEGORIES.some((c) => c.id === m.category) ? m.category : 'note') as MemoryCategory,
      title: String(m.title ?? m.content.slice(0, 60)),
      content: String(m.content),
      createdAt: Number(m.createdAt) || Date.now(),
      updatedAt: Number(m.updatedAt) || Date.now(),
      pinned: Boolean(m.pinned),
      source: m.source ?? 'import',
    }));
}
