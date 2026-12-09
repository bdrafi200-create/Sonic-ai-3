export type AvatarState =
  | 'idle' | 'listening' | 'processing' | 'thinking'
  | 'speaking' | 'executing' | 'success' | 'error' | 'offline' | 'resting';

/** Emotional expression shown on the avatar's face. Distinct from the activity state. */
export type Mood =
  | 'happy' | 'sad' | 'curious' | 'surprised'
  | 'thoughtful' | 'excited' | 'focused' | 'calm' | 'resting';

export interface Attachment {
  name: string;
  mimeType: string;
  /** base64 payload (no data: prefix) for images sent to a vision model */
  data?: string;
  dataUrl?: string;
  size?: number;
  text?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  at: number;
  provider?: string;
  model?: string;
  error?: boolean;
  attachments?: Attachment[];
}

export type MemoryCategory =
  | 'preference' | 'personal' | 'conversation' | 'project'
  | 'task' | 'instruction' | 'knowledge' | 'note';

export interface MemoryEntry {
  id: string;
  category: MemoryCategory;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  pinned?: boolean;
  source?: string;
}

export type ProviderId = 'gemini' | 'openai';

export interface ApiKeyEntry {
  id: string;
  provider: ProviderId;
  label: string;
  /** AES-GCM payload created by lib/crypto — never the plain key */
  encrypted: string;
  baseUrl?: string;
  model?: string;
  createdAt: number;
  lastTest?: { ok: boolean; message: string; at: number };
}

export type PersonalityId =
  | 'friendly' | 'professional' | 'smart' | 'calm' | 'funny' | 'formal' | 'custom';

export interface Settings {
  theme: 'dark' | 'light';
  language: 'auto' | 'en' | 'bn';
  personality: PersonalityId;
  customPersonality?: string;
  answerLength: 'short' | 'balanced' | 'detailed';
  voiceURI?: string;
  rate: number;
  muted: boolean;
  perfMode: 'low' | 'balanced' | 'high';
  autoMemory: boolean;
  confirmSensitive: boolean;
  expressiveness: 'subtle' | 'balanced' | 'expressive';
  continuousMode: boolean;
  selectedProviderId?: string;
  selectedModel?: string;
  companionUrl?: string;
  companionToken?: string;
}

export type TaskStatus =
  | 'queued' | 'planning' | 'awaiting_approval' | 'running'
  | 'paused' | 'done' | 'failed' | 'cancelled';

export type StepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped';

export interface AgentStep {
  id: string;
  title: string;
  skillId: string;
  args: Record<string, unknown>;
  status: StepStatus;
  result?: string;
  error?: string;
  startedAt?: number;
  endedAt?: number;
  verified?: boolean;
}

export interface AgentTask {
  id: string;
  title: string;
  request: string;
  status: TaskStatus;
  priority: number;
  steps: AgentStep[];
  createdAt: number;
  updatedAt: number;
  log: { at: number; level: 'info' | 'warn' | 'error'; text: string }[];
  error?: string;
}

export interface Reminder {
  id: string;
  text: string;
  at: number;
  repeat: 'none' | 'daily' | 'weekly';
  enabled: boolean;
  firedAt?: number;
}

export interface ActivityLog {
  id: string;
  at: number;
  kind: string;
  text: string;
  ok: boolean;
}

export interface ConnectionStatus {
  system: 'online' | 'degraded';
  provider: 'ready' | 'unconfigured' | 'error';
  network: 'online' | 'offline';
}

export type PanelId =
  | 'memory' | 'skills' | 'character' | 'settings' | 'visual'
  | 'agents' | 'documents' | 'developer' | 'keys' | 'permissions'
  | 'reminders' | 'world' | 'about' | 'gesture' | null;
