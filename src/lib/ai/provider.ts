export type ProviderErrorCode =
  | 'no-key'
  | 'auth'
  | 'quota'
  | 'rate'
  | 'network'
  | 'bad-request'
  | 'server'
  | 'cancelled'
  | 'unknown';

export class AIError extends Error {
  code: ProviderErrorCode;
  status?: number;

  constructor(code: ProviderErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'AIError';
    this.code = code;
    this.status = status;
  }
}

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
  parts?: Part[];
}

export interface ChatRequest {
  history: ChatTurn[];
  model?: string;
  system?: string;
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
  onDelta?: (delta: string) => void;
  signal?: AbortSignal;
}

export interface ChatResult {
  text: string;
  model: string;
  demo: boolean;
}

export interface ImageRequest {
  prompt: string;
  signal?: AbortSignal;
}

export interface ImageResult {
  mimeType: string;
  base64: string;
  model: string;
  demo: boolean;
  note?: string;
}

export interface AIProvider {
  id: string;
  label: string;
  chat: (request: ChatRequest) => Promise<ChatResult>;
  image?: (request: ImageRequest) => Promise<ImageResult>;
}

export function toUserMessage(error: unknown): string {
  if (error instanceof AIError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong while contacting the AI service.';
}
