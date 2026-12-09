import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type PersonaId = 'sonic' | 'mentor' | 'engineer' | 'concise' | 'custom';
export type UiLanguage = 'auto' | 'en' | 'bn';
export type AvatarQuality = 'low' | 'medium' | 'high';

export interface SettingsState {
  model: string;
  temperature: number;
  maxOutputTokens: number;
  persona: PersonaId;
  customPersona: string;
  language: UiLanguage;
  voice: {
    lang: 'en-US' | 'bn-BD';
    rate: number;
    pitch: number;
    autoSpeak: boolean;
    voiceURI: string | null;
  };
  avatar: {
    quality: AvatarQuality;
    reduceMotion: boolean;
  };
  demoMode: boolean;
  memoryEnabled: boolean;
  confirmSensitive: boolean;
  desktopNotifications: boolean;
  requestsPerMinute: number;
  update: (patch: Partial<Omit<SettingsState, 'update' | 'reset'>>) => void;
  updateVoice: (patch: Partial<SettingsState['voice']>) => void;
  updateAvatar: (patch: Partial<SettingsState['avatar']>) => void;
  reset: () => void;
}

export const defaultSettings = {
  model: 'gemini-2.5-flash',
  temperature: 0.7,
  maxOutputTokens: 2048,
  persona: 'sonic' as PersonaId,
  customPersona: '',
  language: 'auto' as UiLanguage,
  voice: {
    lang: 'en-US' as const,
    rate: 1,
    pitch: 1,
    autoSpeak: false,
    voiceURI: null,
  },
  avatar: {
    quality: 'medium' as AvatarQuality,
    reduceMotion: false,
  },
  demoMode: false,
  memoryEnabled: true,
  confirmSensitive: true,
  desktopNotifications: false,
  requestsPerMinute: 12,
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaultSettings,
      update: (patch) => set(patch),
      updateVoice: (patch) => set((state) => ({ voice: { ...state.voice, ...patch } })),
      updateAvatar: (patch) => set((state) => ({ avatar: { ...state.avatar, ...patch } })),
      reset: () => set(defaultSettings),
    }),
    { name: 'sonic.settings', version: 1 },
  ),
);
