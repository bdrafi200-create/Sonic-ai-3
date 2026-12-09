import { decryptSecret } from '../crypto';
import type { ApiKeyEntry, Settings } from '../types';
import { AIError } from './errors';
import { geminiGenerate, geminiListModels } from './gemini';
import { openaiGenerate, openaiListModels } from './openai';
import type { AIMessage, AIResult } from './types';

export interface ActiveProvider {
  entry: ApiKeyEntry;
  apiKey: string;
  provider: 'gemini' | 'openai';
  model: string;
  baseUrl?: string;
}

export const DEFAULT_MODEL: Record<'gemini' | 'openai', string> = {
  gemini: 'gemini-2.0-flash',
  openai: 'gpt-4o-mini',
};

export async function resolveActive(keys: ApiKeyEntry[], settings: Settings): Promise<ActiveProvider> {
  if (!keys.length) {
    throw new AIError('No AI provider is configured yet.', {
      code: 'no_key',
      hint: 'Open API Keys and add your own Google Gemini API key (the free tier works) to enable real AI replies.',
    });
  }
  const entry = keys.find((k) => k.id === settings.selectedProviderId) ?? keys[0];
  let apiKey = '';
  try {
    apiKey = await decryptSecret(entry.encrypted);
  } catch {
    throw new AIError('The stored API key could not be decrypted on this device.', {
      code: 'decrypt',
      hint: 'Re-enter the key in API Keys. Browser secrets are bound to this browser profile.',
    });
  }
  if (!apiKey && entry.provider === 'gemini') {
    throw new AIError('The stored API key is empty.', { code: 'no_key', hint: 'Add the key again in API Keys.' });
  }
  const model = settings.selectedModel || entry.model || DEFAULT_MODEL[entry.provider];
  return { entry, apiKey, provider: entry.provider, model, baseUrl: entry.baseUrl };
}

export interface RouteOptions {
  keys: ApiKeyEntry[];
  settings: Settings;
  messages: AIMessage[];
  system?: string;
  json?: boolean;
  needVision?: boolean;
  complexity?: 'simple' | 'standard' | 'complex';
  maxTokensOverride?: number;
  signal?: AbortSignal;
}

function limitsFor(complexity: RouteOptions['complexity']): number {
  if (complexity === 'simple') return 700;
  if (complexity === 'complex') return 3072;
  return 1536;
}

export async function routeGenerate(opts: RouteOptions): Promise<AIResult> {
  const active = await resolveActive(opts.keys, opts.settings);
  const maxTokens = opts.maxTokensOverride ?? limitsFor(opts.complexity ?? 'standard');

  const generate = async (model: string) => {
    if (active.provider === 'gemini') {
      return geminiGenerate({
        apiKey: active.apiKey,
        model,
        system: opts.system,
        messages: opts.messages,
        maxTokens,
        json: opts.json,
        signal: opts.signal,
      });
    }
    return openaiGenerate({
      apiKey: active.apiKey,
      model,
      baseUrl: active.baseUrl,
      system: opts.system,
      messages: opts.messages,
      maxTokens,
      json: opts.json,
      signal: opts.signal,
    });
  };

  let model = active.model;
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await generate(model);
      return { text: result.text, model, provider: active.provider, usage: result.usage };
    } catch (err) {
      lastError = err;
      const aiErr = err instanceof AIError ? err : new AIError(String(err));
      if (aiErr.code === 'model_missing' && attempt === 0 && model !== DEFAULT_MODEL[active.provider]) {
        model = DEFAULT_MODEL[active.provider];
        continue;
      }
      if (!aiErr.retryable || attempt === 1 || opts.signal?.aborted) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }

  throw lastError instanceof Error ? lastError : new AIError('The AI request failed.', { code: 'unknown' });
}

export async function listModelsFor(entry: ApiKeyEntry, apiKey: string) {
  return entry.provider === 'gemini'
    ? geminiListModels(apiKey)
    : openaiListModels(apiKey, entry.baseUrl);
}

export async function testEntry(entry: ApiKeyEntry, apiKey: string): Promise<{ ok: boolean; message: string }> {
  try {
    const models = await listModelsFor(entry, apiKey);
    if (!models.length) return { ok: false, message: 'Key accepted but no text model is available for it.' };
    return { ok: true, message: `Key works — ${models.length} model(s) available.` };
  } catch (err) {
    const e = err as AIError;
    return { ok: false, message: e.hint ? `${e.message} — ${e.hint}` : e.message };
  }
}

export function decideComplexity(text: string): 'simple' | 'standard' | 'complex' {
  const words = text.trim().split(/\s+/).length;
  if (/\b(plan|analy[sz]e|research|compare|build|write code|step by step|explain in detail)\b/i.test(text) || words > 120) {
    return 'complex';
  }
  if (words < 12) return 'simple';
  return 'standard';
}
