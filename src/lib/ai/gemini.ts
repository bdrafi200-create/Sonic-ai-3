import { AIError, mapHttpError, networkError } from './errors';
import type { AIMessage } from './types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

function toContents(messages: AIMessage[]) {
  return messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [
      ...(m.text ? [{ text: m.text }] : []),
      ...(m.images ?? []).map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })),
    ] as GeminiPart[],
  }));
}

export async function geminiGenerate(opts: {
  apiKey: string;
  model: string;
  system?: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  signal?: AbortSignal;
}): Promise<{ text: string; usage?: { input?: number; output?: number } }> {
  const url = `${BASE}/models/${encodeURIComponent(opts.model)}:generateContent?key=${encodeURIComponent(opts.apiKey)}`;
  const body: Record<string, unknown> = {
    contents: toContents(opts.messages),
    generationConfig: {
      temperature: opts.temperature ?? 0.7,
      maxOutputTokens: opts.maxTokens ?? 2048,
      ...(opts.json ? { responseMimeType: 'application/json' } : {}),
    },
  };
  if (opts.system) body.systemInstruction = { parts: [{ text: opts.system }] };

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: opts.signal,
    });
  } catch (err) {
    throw networkError(err);
  }

  if (!res.ok) throw mapHttpError(res.status, await res.text());

  const data = await res.json() as {
    candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
    promptFeedback?: { blockReason?: string };
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };

  if (data.promptFeedback?.blockReason) {
    throw new AIError(`The provider blocked this request (${data.promptFeedback.blockReason}).`, {
      code: 'blocked',
      hint: 'Rephrase the request. Safety filters are applied by the provider.',
    });
  }

  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  if (!text) {
    throw new AIError('The provider returned an empty response.', {
      code: 'empty',
      retryable: true,
      hint: candidate?.finishReason ? `Finish reason: ${candidate.finishReason}` : undefined,
    });
  }

  return {
    text,
    usage: {
      input: data.usageMetadata?.promptTokenCount,
      output: data.usageMetadata?.candidatesTokenCount,
    },
  };
}

export interface ModelInfo { id: string; displayName: string; vision: boolean }

export async function geminiListModels(apiKey: string): Promise<ModelInfo[]> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/models?pageSize=100&key=${encodeURIComponent(apiKey)}`);
  } catch (err) {
    throw networkError(err);
  }
  if (!res.ok) throw mapHttpError(res.status, await res.text());
  const data = await res.json() as {
    models?: { name: string; displayName?: string; supportedGenerationMethods?: string[] }[];
  };
  return (data.models ?? [])
    .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent'))
    .map((m) => ({
      id: m.name.replace(/^models\//, ''),
      displayName: m.displayName ?? m.name,
      vision: true,
    }));
}
