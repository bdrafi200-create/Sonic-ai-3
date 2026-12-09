import { createContext, useContext } from 'react';
import type { MemoryCategory, PanelId } from './types';
import type { SkillResult } from './skills/registry';

export interface SonicApi {
  runAI: (prompt: string, opts?: { system?: string; json?: boolean; images?: { mimeType: string; data: string }[] }) => Promise<string>;
  ask: (text: string, attachments?: import('./types').Attachment[]) => Promise<void>;
  openPanel: (panel: PanelId) => void;
  closePanel: () => void;
  speak: (text: string) => void;
  confirm: (message: string) => Promise<boolean>;
  toast: (message: string, tone?: 'info' | 'ok' | 'warn' | 'error') => void;
  runSkill: (id: string, args: Record<string, unknown>) => Promise<SkillResult>;
  planAndRun: (request: string) => Promise<void>;
  runTask: (id: string) => Promise<void>;
  createWebsite: (description: string) => Promise<void>;
  captureScreen: () => Promise<string>;
  share: (text: string) => Promise<boolean>;
  saveMemory: (title: string, content: string, category?: MemoryCategory) => string;
  addReminder: (text: string, at: number, repeat: 'none' | 'daily' | 'weekly') => void;
  exportData: (format: string) => void;
  testKey: () => Promise<string>;
  busy: boolean;
  cancelRequest: () => void;
  voice: {
    listening: boolean;
    interim: string;
    speaking: boolean;
    support: { recognition: boolean; synthesis: boolean };
    start: () => void;
    stop: () => void;
    stopSpeaking: () => void;
    speak: (text: string) => void;
  };
}

const SonicContext = createContext<SonicApi | null>(null);
export const SonicProvider = SonicContext.Provider;

export function useSonic(): SonicApi {
  const ctx = useContext(SonicContext);
  if (!ctx) throw new Error('useSonic must be used inside the SONIC provider');
  return ctx;
}
