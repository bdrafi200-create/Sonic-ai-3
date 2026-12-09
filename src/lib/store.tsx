import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  ActivityLog, AgentTask, ApiKeyEntry, AvatarState, Mood,
  ChatMessage, MemoryEntry, Reminder, Settings,
} from './types';
import { readJson, writeJson } from './storage';

export interface AppState {
  messages: ChatMessage[];
  memories: MemoryEntry[];
  tasks: AgentTask[];
  keys: ApiKeyEntry[];
  settings: Settings;
  reminders: Reminder[];
  activity: ActivityLog[];
  avatar: AvatarState;
  mood: Mood;
  selectedCountry: string;
  disabledSkills: string[];
}

export const defaultSettings: Settings = {
  theme: 'dark',
  language: 'auto',
  personality: 'friendly',
  answerLength: 'balanced',
  rate: 1,
  muted: false,
  perfMode: 'balanced',
  autoMemory: false,
  confirmSensitive: true,
  expressiveness: 'balanced',
  continuousMode: false,
};

const STATE_KEY = 'state';
const MAX_MESSAGES = 200;
const MAX_ACTIVITY = 150;

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function initialState(): AppState {
  const saved = readJson<Partial<AppState>>(STATE_KEY, {});
  return {
    messages: Array.isArray(saved.messages) ? saved.messages : [],
    memories: Array.isArray(saved.memories) ? saved.memories : [],
    tasks: Array.isArray(saved.tasks) ? saved.tasks : [],
    keys: Array.isArray(saved.keys) ? saved.keys : [],
    settings: { ...defaultSettings, ...(saved.settings ?? {}) },
    reminders: Array.isArray(saved.reminders) ? saved.reminders : [],
    activity: Array.isArray(saved.activity) ? saved.activity : [],
    avatar: 'idle',
    mood: 'calm',
    selectedCountry: saved.selectedCountry ?? 'BD',
    disabledSkills: Array.isArray(saved.disabledSkills) ? saved.disabledSkills : [],
  };
}

interface AppContextValue {
  state: AppState;
  set: (updater: (prev: AppState) => AppState) => void;
  pushMessage: (message: Pick<ChatMessage, 'role' | 'text'> & Partial<ChatMessage>) => ChatMessage;
  setAvatar: (state: AvatarState) => void;
  setMood: (mood: Mood) => void;
  log: (kind: string, text: string, ok?: boolean) => void;
  patchSettings: (patch: Partial<Settings>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Persist everything except the ephemeral avatar state and expression.
  useEffect(() => {
    const { avatar: _avatar, mood: _mood, ...persisted } = state;
    writeJson(STATE_KEY, persisted);
  }, [state]);

  const set = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => updater(prev));
  }, []);

  const pushMessage = useCallback<AppContextValue['pushMessage']>((message) => {
    const full: ChatMessage = {
      id: message.id ?? uid('msg'),
      at: message.at ?? Date.now(),
      role: message.role,
      text: message.text,
      provider: message.provider,
      model: message.model,
      error: message.error,
      attachments: message.attachments,
    };
    setState((prev) => ({ ...prev, messages: [...prev.messages, full].slice(-MAX_MESSAGES) }));
    return full;
  }, []);

  const setAvatar = useCallback((avatar: AvatarState) => {
    setState((prev) => (prev.avatar === avatar ? prev : { ...prev, avatar }));
  }, []);

  const setMood = useCallback((mood: Mood) => {
    setState((prev) => (prev.mood === mood ? prev : { ...prev, mood }));
  }, []);

  const log = useCallback<AppContextValue['log']>((kind, text, ok = true) => {
    setState((prev) => ({
      ...prev,
      activity: [{ id: uid('act'), at: Date.now(), kind, text, ok }, ...prev.activity].slice(0, MAX_ACTIVITY),
    }));
  }, []);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({ state, set, pushMessage, setAvatar, setMood, log, patchSettings }),
    [state, set, pushMessage, setAvatar, setMood, log, patchSettings],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

export type { ActivityLog, AgentTask, ApiKeyEntry, MemoryEntry, Reminder, Settings };
