export interface AIMessageImage { mimeType: string; data: string }

export interface AIMessage {
  role: 'user' | 'assistant';
  text: string;
  images?: AIMessageImage[];
}

export interface AIResult {
  text: string;
  model: string;
  provider: string;
  usage?: { input?: number; output?: number };
}
