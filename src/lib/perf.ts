export type PerfMode = 'low' | 'balanced' | 'high';

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export function detectPerfMode(): PerfMode {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  if (!supportsWebGL() || cores <= 2 || memory <= 2) return 'low';
  if (cores >= 8 && memory >= 8) return 'high';
  return 'balanced';
}

export const PERF_COPY: Record<PerfMode, { label: string; detail: string }> = {
  low: { label: 'Low', detail: 'Static orb, fewer particles, no continuous rendering.' },
  balanced: { label: 'Balanced', detail: 'Animated orb at a capped resolution.' },
  high: { label: 'High', detail: 'Full particles and shader detail.' },
};
