export class AIError extends Error {
  code: string;
  retryable: boolean;
  hint?: string;

  constructor(message: string, opts: { code?: string; retryable?: boolean; hint?: string } = {}) {
    super(message);
    this.name = 'AIError';
    this.code = opts.code ?? 'unknown';
    this.retryable = opts.retryable ?? false;
    this.hint = opts.hint;
  }
}

export function mapHttpError(status: number, bodyText: string): AIError {
  let message = bodyText.slice(0, 400) || `HTTP ${status}`;
  try {
    const parsed = JSON.parse(bodyText) as { error?: { message?: string; status?: string } };
    if (parsed.error?.message) message = parsed.error.message;
  } catch { /* not json */ }

  if (status === 400 || status === 401 || status === 403) {
    return new AIError(message, {
      code: 'auth',
      retryable: false,
      hint: 'The API key was rejected. Open API Keys, test the key, and check that it is enabled for this provider.',
    });
  }
  if (status === 404) {
    return new AIError(message, {
      code: 'model_missing',
      retryable: false,
      hint: 'That model is not available for this key. Pick another model in API Keys → Models.',
    });
  }
  if (status === 429) {
    return new AIError(message, {
      code: 'quota',
      retryable: true,
      hint: 'The provider free-tier quota is exhausted. SONIC AI stops here instead of switching to a paid tier — try again later or pick another model.',
    });
  }
  if (status >= 500) {
    return new AIError(message, { code: 'provider_down', retryable: true, hint: 'The provider returned a server error.' });
  }
  return new AIError(message, { code: `http_${status}`, retryable: false });
}

export function networkError(err: unknown): AIError {
  const message = err instanceof Error ? err.message : String(err);
  if (/abort/i.test(message)) return new AIError('Request cancelled.', { code: 'aborted' });
  return new AIError(`Network request failed: ${message}`, {
    code: 'network',
    retryable: true,
    hint: 'Check the internet connection. A browser build calls the provider directly, so the provider must allow cross-origin requests.',
  });
}
