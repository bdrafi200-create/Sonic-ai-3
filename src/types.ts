export type ChatRole = 'user' | 'assistant' | 'system';

export interface AttachmentRef {
  id: string;
  name: string;
  mime: string;
  kind: 'image' | 'document' | 'text';
  size: number;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  model?: string;
  demo?: boolean;
  error?: boolean;
  attachments?: AttachmentRef[];
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export type MemoryKind = 'fact' | 'preference' | 'project' | 'conversation';

export interface MemoryRecord {
  id: string;
  kind: MemoryKind;
  text: string;
  tags: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  source?: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  status: 'active' | 'paused' | 'done';
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export type ReminderRepeat = 'none' | 'daily' | 'weekly';

export interface ReminderRecord {
  id: string;
  text: string;
  /** Next fire time (epoch ms). */
  at: number;
  repeat: ReminderRepeat;
  enabled: boolean;
  lastFiredAt?: number;
  createdAt: number;
}

export type ActivityCategory = 'ai' | 'voice' | 'security' | 'agent' | 'skill' | 'memory' | 'system';

export interface ActivityEntry {
  id: string;
  at: number;
  category: ActivityCategory;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface NotificationItem {
  id: string;
  at: number;
  title: string;
  body: string;
  level: 'info' | 'success' | 'warn' | 'error';
  read: boolean;
}

export type AgentStepStatus = 'pending' | 'running' | 'done' | 'failed' | 'skipped';

export interface AgentStep {
  id: string;
  title: string;
  skillId: string | null;
  input: string;
  status: AgentStepStatus;
  attempts: number;
  result?: string;
  verified?: boolean;
  sensitive?: boolean;
}

export type AgentTaskStatus =
  | 'queued'
  | 'running'
  | 'awaiting-approval'
  | 'done'
  | 'failed'
  | 'cancelled';

export interface AgentTask {
  id: string;
  goal: string;
  status: AgentTaskStatus;
  steps: AgentStep[];
  createdAt: number;
  finishedAt?: number;
  summary?: string;
  demo?: boolean;
}

export interface AttachmentPayload {
  ref: AttachmentRef;
  /** base64 (no data: prefix) for binary parts */
  base64?: string;
  /** extracted / raw text for text parts */
  text?: string;
}

export interface UsageSample {
  at: number;
  model: string;
  chars: number;
  demo: boolean;
}
