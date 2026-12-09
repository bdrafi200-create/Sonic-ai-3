import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ActivityCategory, ActivityEntry, AgentTask, NotificationItem } from '../types';

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';

interface RuntimeState {
  activity: ActivityEntry[];
  notifications: NotificationItem[];
  tasks: AgentTask[];
  voiceState: VoiceState;
  /** Increments when a command asks the assistant to start listening. */
  listenRequest: number;
  requestListen: () => void;
  log: (category: ActivityCategory, message: string, level?: ActivityEntry['level']) => void;
  notify: (title: string, body: string, level?: NotificationItem['level']) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
  clearActivity: () => void;
  setVoiceState: (state: VoiceState) => void;
  upsertTask: (task: AgentTask) => void;
  removeTask: (id: string) => void;
  clearTasks: () => void;
}

const cap = <T,>(items: T[], max: number): T[] => (items.length > max ? items.slice(0, max) : items);

export const useRuntime = create<RuntimeState>()(
  persist(
    (set) => ({
      activity: [],
      notifications: [],
      tasks: [],
      voiceState: 'idle',
      listenRequest: 0,
      requestListen: () => set((state) => ({ listenRequest: state.listenRequest + 1 })),
      log: (category, message, level = 'info') =>
        set((state) => ({
          activity: cap(
            [
              {
                id: `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                at: Date.now(),
                category,
                level,
                message,
              },
              ...state.activity,
            ],
            250,
          ),
        })),
      notify: (title, body, level = 'info') =>
        set((state) => ({
          notifications: cap(
            [
              {
                id: `ntf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                at: Date.now(),
                title,
                body,
                level,
                read: false,
              },
              ...state.notifications,
            ],
            60,
          ),
        })),
      markAllRead: () => set((state) => ({ notifications: state.notifications.map((n) => ({ ...n, read: true })) })),
      clearNotifications: () => set({ notifications: [] }),
      clearActivity: () => set({ activity: [] }),
      setVoiceState: (voiceState) => set({ voiceState }),
      upsertTask: (task) =>
        set((state) => {
          const existing = state.tasks.findIndex((t) => t.id === task.id);
          const next = existing >= 0 ? state.tasks.map((t) => (t.id === task.id ? task : t)) : [task, ...state.tasks];
          return { tasks: cap(next, 25) };
        }),
      removeTask: (id) => set((state) => ({ tasks: state.tasks.filter((t) => t.id !== id) })),
      clearTasks: () => set({ tasks: [] }),
    }),
    {
      name: 'sonic.runtime',
      version: 1,
      partialize: (state) => ({ activity: state.activity, notifications: state.notifications, tasks: state.tasks }),
    },
  ),
);
