export type SkillCategory =
  | 'system'
  | 'web'
  | 'memory'
  | 'device'
  | 'vision'
  | 'document'
  | 'code'
  | 'productivity'
  | 'automation';

export type Permission =
  | 'microphone'
  | 'clipboard'
  | 'notifications'
  | 'files'
  | 'camera'
  | 'location'
  | 'navigation'
  | 'network'
  | 'code-execution';

export interface SkillContext {
  confirm: (message: string) => Promise<boolean>;
  notify: (title: string, body: string, level?: 'info' | 'success' | 'warn' | 'error') => void;
  log: (message: string, level?: 'info' | 'warn' | 'error') => void;
  openUrl: (url: string) => void;
  hasApiKey: () => Promise<boolean>;
}

export interface SkillResult {
  ok: boolean;
  summary: string;
  detail?: string;
  /** true only when the skill itself checked that the effect happened */
  verified: boolean;
  data?: unknown;
}

export interface SkillDefinition {
  id: string;
  name: string;
  category: SkillCategory;
  description: string;
  permissions: Permission[];
  sensitive: boolean;
  /** false for skills that need UI context (e.g. an attached image) */
  agentInvocable: boolean;
  availability: () => { ok: boolean; reason?: string };
  run: (input: string, ctx: SkillContext) => Promise<SkillResult>;
}
