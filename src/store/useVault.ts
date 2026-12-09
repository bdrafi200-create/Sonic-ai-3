import { create } from 'zustand';
import { getVaultMeta, hasApiKey } from '../lib/security/vault';

interface VaultState {
  hasKey: boolean;
  persistence: 'persistent' | 'session' | null;
  updatedAt: number | null;
  refresh: () => Promise<void>;
}

export const useVault = create<VaultState>()((set) => ({
  hasKey: false,
  persistence: null,
  updatedAt: null,
  refresh: async () => {
    const [present, meta] = await Promise.all([hasApiKey(), getVaultMeta()]);
    set({ hasKey: present, persistence: meta?.persistence ?? null, updatedAt: meta?.updatedAt ?? null });
  },
}));
