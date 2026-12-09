import { AIError, mapHttpError, networkError } from './errors';
import type { AIMessage } from './types';

const DEFAULT_BASE = 'https://api.openai.com/v1';

function base(baseUrl?: string) {
  return (baseUrl?.trim() || DEFAULT_BASE).replace(/\/+$/, '');
}

function contentFor(m: AIMessage) {
  if (!m.images?.length) return m.text;
  return [
    ...(m.text ? [{ type: 'text', text: m.text }] : []),
    ...m.images.map((img) => ({
      type: 'image_url',
      image_url: { url: `data:${img.mimeType};base64,${img.data}` },
    })),
  ];
}

export async function openaiGenerate(opts: {
  apiKey: string;
  model: string;
  baseUrl?: string;
  system?: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  signal?: AbortSignal;
}): Promise<{ text: string; usage?: { input?: number; output?: number } }> {
  const messages = [
    ...(opts.system ? [{ role: 'system', content: opts.system }] : []),
    ...opts.messages.map((m) => ({ role: m.role, content: contentFor(m) })),
  ];

  let res: Response;
  try {
    res = await fetch(`${base(opts.baseUrl)}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: opts.model,
        messages,
        temperature: opts.temperature ?? 0.7,
        max_tokens: opts.maxTokens ?? 2048,
        ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: opts.signal,
    });
  } catch (err) {
    throw networkError(err);
  }

  if (!res.ok) throw mapHttpError(res.status, await res.text());
  const data = await res.json() as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const text = data.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) {
    throw new AIError('The provider returned an empty response.', { code: 'empty', retryable: true });
  }
  return { text, usage: { input: data.usage?.prompt_tokens, output: data.usage?.completion_tokens } };
}

export async function openaiListModels(apiKey: string, baseUrl?: string) {
  let res: Response;
  try {
    res = await fetch(`${base(baseUrl)}/models`, {
      headers: apiKey ? { authorization: `Bearer ${apiKey}` } : undefined,
    });
  } catch (err) {
    throw networkError(err);
  }
  if (!res.ok) throw mapHttpError(res.status, await res.text());
  const data = await res.json() as { data?: { id: string }[] };
  return (data.data ?? []).map((m) => ({ id: m.id, displayName: m.id, vision: /vision|gpt-4o|gpt-4\.1|llava/i.test(m.id) }));
}
