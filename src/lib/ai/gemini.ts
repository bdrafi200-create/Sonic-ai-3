import { AIError, type ChatRequest, type ChatResult, type ImageRequest, type ImageResult, type Part } from './provider';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta';

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GeminiErrorBody {
  error?: { code?: number; message?: string; status?: string };
}

function mapError(status: number, body: GeminiErrorBody | null): AIError {
  const providerMessage = body?.error?.message ?? '';
  if (status === 400) {
    return new AIError(
      'bad-request',
      `The request was rejected by Gemini${providerMessage ? `: ${providerMessage}` : '.'} Check the model name and your input.`,
      status,
    );
  }
  if (status === 401 || status === 403) {
    return new AIError('auth', 'Your API key was rejected by Gemini. Open Settings and verify the key, then try again.', status);
  }
  if (status === 429) {
    return new AIError(
      'rate',
      'Gemini is rate-limiting this key (free tier quota). Wait a moment or raise the request spacing in Settings.',
      status,
    );
  }
  if (status >= 500) {
    return new AIError('server', 'Gemini is temporarily unavailable. Please retry in a moment.', status);
  }
  return new AIError('unknown', providerMessage || `Gemini request failed with status ${status}.`, status);
}

function buildContents(request: ChatRequest) {
  return request.history.map((turn) => ({
    role: turn.role === 'assistant' ? 'model' : 'user',
    parts: (turn.parts ?? [{ text: turn.text }]) as Part[],
  }));
}

function buildBody(request: ChatRequest) {
  const generationConfig: Record<string, unknown> = {
    temperature: request.temperature ?? 0.7,
    maxOutputTokens: request.maxTokens ?? 2048,
  };
  if (request.json) generationConfig.responseMimeType = 'application/json';
  return {
    contents: buildContents(request),
    ...(request.system ? { systemInstruction: { parts: [{ text: request.system }] } } : {}),
    generationConfig,
  };
}

function extractText(parts: GeminiPart[] | undefined): string {
  if (!parts) return '';
  return parts.map((part) => part.text ?? '').join('');
}

export function createGeminiProvider(getKey: () => Promise<string | null>): {
  chat: (request: ChatRequest) => Promise<ChatResult>;
  image: (request: ImageRequest) => Promise<ImageResult>;
} {
  async function chat(request: ChatRequest): Promise<ChatResult> {
    const key = await getKey();
    if (!key) throw new AIError('no-key', 'No Gemini API key configured. Add your own key in Settings → AI provider.');

    const model = request.model ?? 'gemini-2.5-flash';
    const response = await fetch(`${API_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(buildBody(request)),
      signal: request.signal,
    }).catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') throw new AIError('cancelled', 'Request cancelled.');
      throw new AIError('network', 'Could not reach Gemini. Check your connection and try again.');
    });

    if (!response.ok) {
      let body: GeminiErrorBody | null = null;
      try {
        body = (await response.json()) as GeminiErrorBody;
      } catch {
        body = null;
      }
      throw mapError(response.status, body);
    }

    if (!response.body) {
      // Non-streaming fallback (e.g. proxy stripped the stream).
      const payload = (await response.json()) as { candidates?: { content?: { parts?: GeminiPart[] } }[] };
      const text = extractText(payload.candidates?.[0]?.content?.parts);
      request.onDelta?.(text);
      return { text, model, demo: false };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';
      for (const event of events) {
        for (const line of event.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const data = line.slice(5).trim();
          if (!data || data === '[DONE]') continue;
          try {
            const parsed = JSON.parse(data) as { candidates?: { content?: { parts?: GeminiPart[] } }[] };
            const delta = extractText(parsed.candidates?.[0]?.content?.parts);
            if (delta) {
              text += delta;
              request.onDelta?.(delta);
            }
          } catch {
            // Partial JSON frame — ignored; the next frame completes it.
          }
        }
      }
    }

    if (!text.trim()) {
      throw new AIError('unknown', 'Gemini returned an empty response. Try again or pick another model.');
    }
    return { text, model, demo: false };
  }

  async function image(request: ImageRequest): Promise<ImageResult> {
    const key = await getKey();
    if (!key) throw new AIError('no-key', 'No Gemini API key configured. Add your own key in Settings → AI provider.');
    const model = 'gemini-2.5-flash-image';

    const response = await fetch(`${API_BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: request.prompt }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      }),
      signal: request.signal,
    }).catch(() => {
      throw new AIError('network', 'Could not reach Gemini. Check your connection and try again.');
    });

    if (!response.ok) {
      let body: GeminiErrorBody | null = null;
      try {
        body = (await response.json()) as GeminiErrorBody;
      } catch {
        body = null;
      }
      throw mapError(response.status, body);
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: GeminiPart[] } }[];
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((part) => part.inlineData?.data);
    if (!imagePart?.inlineData) {
      const note = extractText(parts).trim();
      throw new AIError(
        'unknown',
        note
          ? `The model replied without an image: ${note.slice(0, 240)}`
          : 'The model returned no image. Image generation needs a model that supports image output.',
      );
    }
    return { mimeType: imagePart.inlineData.mimeType, base64: imagePart.inlineData.data, model, demo: false };
  }

  return { chat, image };
}
