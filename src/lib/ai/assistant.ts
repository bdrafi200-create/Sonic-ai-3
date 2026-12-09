import { memoryContext } from '../memory';
import { systemPrompt } from '../personality';
import type { ApiKeyEntry, Attachment, ChatMessage, MemoryEntry, Settings } from '../types';
import { routeGenerate, decideComplexity } from './router';
import type { AIMessage, AIResult } from './types';

export async function ask(opts: {
  text: string;
  attachments?: Attachment[];
  history: ChatMessage[];
  memories: MemoryEntry[];
  keys: ApiKeyEntry[];
  settings: Settings;
  signal?: AbortSignal;
}): Promise<AIResult> {
  const images = (opts.attachments ?? [])
    .filter((a) => a.data && a.mimeType.startsWith('image/'))
    .map((a) => ({ mimeType: a.mimeType, data: a.data as string }));

  const history: AIMessage[] = opts.history
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && !m.error && m.text)
    .slice(-12)
    .map((m) => ({ role: m.role as 'user' | 'assistant', text: m.text }));

  const messages: AIMessage[] = [...history, { role: 'user', text: opts.text, images }];

  return routeGenerate({
    keys: opts.keys,
    settings: opts.settings,
    messages,
    system: systemPrompt(opts.settings, memoryContext(opts.memories, opts.text)),
    needVision: images.length > 0,
    complexity: decideComplexity(opts.text),
    signal: opts.signal,
  });
}
