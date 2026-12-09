import type { UsageSample } from '../../types';

const STORAGE_KEY = 'sonic.usage';
const WINDOW_MS = 60_000;
const MAX_SAMPLES = 400;

function read(): UsageSample[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as UsageSample[]) : [];
  } catch {
    return [];
  }
}

function write(samples: UsageSample[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(samples.slice(-MAX_SAMPLES)));
  } catch {
    // Quota errors are non-fatal for the monitor.
  }
}

export function recordUsage(model: string, chars: number, demo: boolean) {
  const samples = read();
  samples.push({ at: Date.now(), model, chars, demo });
  write(samples);
}

export interface UsageStats {
  lastMinute: number;
  lastHour: number;
  total: number;
  estimatedTokens: number;
  byModel: { model: string; count: number }[];
}

export function usageStats(): UsageStats {
  const now = Date.now();
  const samples = read();
  const byModelMap = new Map<string, number>();
  let estimatedChars = 0;
  for (const sample of samples) {
    byModelMap.set(sample.model, (byModelMap.get(sample.model) ?? 0) + 1);
    estimatedChars += sample.chars;
  }
  return {
    lastMinute: samples.filter((sample) => now - sample.at < WINDOW_MS).length,
    lastHour: samples.filter((sample) => now - sample.at < 3_600_000).length,
    total: samples.length,
    estimatedTokens: Math.round(estimatedChars / 4),
    byModel: [...byModelMap.entries()]
      .map(([model, count]) => ({ model, count }))
      .sort((a, b) => b.count - a.count),
  };
}

/** Client-side pacing so a free-tier key is not hammered by the UI. */
export function rateLimitStatus(requestsPerMinute: number): { ok: boolean; waitMs: number } {
  const now = Date.now();
  const recent = read().filter((sample) => !sample.demo && now - sample.at < WINDOW_MS);
  if (recent.length < requestsPerMinute) return { ok: true, waitMs: 0 };
  const oldest = recent[0]?.at ?? now;
  return { ok: false, waitMs: Math.max(500, WINDOW_MS - (now - oldest)) };
}

export function clearUsage() {
  write([]);
}
