import { useEffect, useMemo, useState } from 'react';
import { Activity, Code2, Gauge, ListTree, RefreshCw, Trash2 } from 'lucide-react';
import { useSettings } from '../store/useSettings';
import { useRuntime } from '../store/useRuntime';
import { useChatStore } from '../store/useChatStore';
import { clearUsage, usageStats } from '../lib/ai/usage';
import { buildSystemPrompt, MODELS } from '../lib/ai/brain';
import { skillsSummary } from '../lib/skills/registry';
import { formatBytes, formatDateTime, timeAgo } from '../lib/format';
import { Badge, Button, Panel, Select, Stat } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

function useFps(active: boolean) {
  const [fps, setFps] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let last = performance.now();
    let count = 0;
    const tick = (time: number) => {
      count += 1;
      if (time - last >= 500) {
        setFps(Math.round((count * 1000) / (time - last)));
        count = 0;
        last = time;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return fps;
}

export default function DeveloperPage() {
  const settings = useSettings();
  const activity = useRuntime((state) => state.activity);
  const clearActivity = useRuntime((state) => state.clearActivity);
  const conversations = useChatStore((state) => state.conversations);
  const [usage, setUsage] = useState(usageStats());
  const [filter, setFilter] = useState<'all' | 'ai' | 'agent' | 'skill' | 'voice' | 'security' | 'system'>('all');
  const [live, setLive] = useState(true);
  const fps = useFps(live);

  useEffect(() => {
    const timer = window.setInterval(() => setUsage(usageStats()), 2500);
    return () => window.clearInterval(timer);
  }, []);

  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
  const promptPreview = useMemo(
    () => buildSystemPrompt(settings, [], skillsSummary()),
    // Rebuild when the persona or language changes.
    [settings.persona, settings.customPersona, settings.language, settings.memoryEnabled],
  );

  const filtered = filter === 'all' ? activity : activity.filter((entry) => entry.category === filter);

  return (
    <div>
      <PageHeader
        title="Developer Studio"
        description="Model routing, request pacing, live render performance, the exact system prompt and the audit trail — no hidden layers."
        icon={<Code2 size={18} />}
        actions={<Badge tone="aqua">{MODELS.find((model) => model.id === settings.model)?.label ?? settings.model}</Badge>}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Model routing</h2>
            <Button size="sm" variant="ghost" onClick={() => setUsage(usageStats())}>
              <RefreshCw size={11} /> Refresh
            </Button>
          </div>
          <Select value={settings.model} onChange={(event) => settings.update({ model: event.target.value })} aria-label="Model">
            {MODELS.map((model) => (
              <option key={model.id} value={model.id}>
                {model.label} — {model.note}
              </option>
            ))}
          </Select>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="Last min" value={usage.lastMinute} hint={`limit ${settings.requestsPerMinute}`} />
            <Stat label="Last hour" value={usage.lastHour} tone="mint" />
            <Stat label="Total calls" value={usage.total} tone="plasma" />
            <Stat label="Est. tokens" value={usage.estimatedTokens} hint="chars ÷ 4" tone="aqua" />
          </div>
          {usage.byModel.length ? (
            <div className="mt-2.5 space-y-1">
              {usage.byModel.map((entry) => (
                <div key={entry.model} className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-mute">{entry.model}</span>
                  <span className="text-ink/80">{entry.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-mute">No requests recorded yet. Counters are local estimates.</p>
          )}
          <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2">
            <span className="text-[10px] text-mute/70">Conversations cached: {conversations.length}</span>
            <Button size="sm" variant="ghost" onClick={() => { clearUsage(); setUsage(usageStats()); }}>
              <Trash2 size={11} /> Reset counters
            </Button>
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
              <Gauge size={12} /> Performance engine
            </h2>
            <Button size="sm" variant="ghost" onClick={() => setLive((value) => !value)}>
              {live ? 'Pause' : 'Resume'}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Frame rate" value={live ? `${fps} fps` : 'paused'} tone={fps && fps < 30 ? 'coral' : 'mint'} hint="this tab, live" />
            <Stat label="JS heap" value={memory ? formatBytes(memory.usedJSHeapSize) : 'n/a'} hint={memory ? `limit ${formatBytes(memory.jsHeapSizeLimit)}` : 'Chrome only'} />
            <Stat label="Logical cores" value={navigator.hardwareConcurrency ?? '?'} tone="aqua" />
            <Stat label="Pixel ratio" value={`${window.devicePixelRatio}×`} tone="plasma" hint={`avatar ${settings.avatar.quality}`} />
          </div>
          <div className="mt-3 space-y-1.5 text-[11px] leading-relaxed text-mute">
            <p>· The avatar drops its pixel ratio automatically below ~32 fps and pauses when the tab is hidden.</p>
            <p>· Low-quality mode renders ~900 particles instead of ~4,200.</p>
            <p>· Requests are paced to {settings.requestsPerMinute}/min before they leave the browser.</p>
          </div>
        </Panel>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel className="p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <ListTree size={12} /> System prompt
          </h2>
          <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/5 bg-black/25 p-3 font-mono text-[10px] leading-relaxed text-mute">
            {promptPreview}
          </pre>
          <p className="mt-2 text-[10px] text-mute/60">Memories are appended per request when relevant; this preview omits them.</p>
        </Panel>

        <Panel className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
              <Activity size={12} /> Audit trail
            </h2>
            <Button size="sm" variant="ghost" onClick={clearActivity} disabled={activity.length === 0}>
              <Trash2 size={11} /> Clear
            </Button>
          </div>
          <div className="mb-2 flex flex-wrap gap-1">
            {(['all', 'ai', 'agent', 'skill', 'voice', 'security', 'system'] as const).map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setFilter(category)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${
                  filter === category ? 'bg-aqua/15 text-aqua' : 'bg-white/[0.04] text-mute hover:text-ink'
                }`}
              >
                {category}
              </button>
            ))}
          </div>
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-[11px] text-mute">No entries for this filter.</p>
            ) : (
              filtered.slice(0, 80).map((entry) => (
                <div key={entry.id} className="flex items-start gap-2 rounded-lg border border-white/[0.04] bg-white/[0.02] px-2 py-1.5">
                  <span
                    className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                      entry.level === 'error' ? 'bg-coral' : entry.level === 'warn' ? 'bg-plasma' : 'bg-aqua/70'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-[11px] leading-relaxed text-ink/85">{entry.message}</p>
                    <p className="text-[10px] text-mute/60">
                      {entry.category} · {formatDateTime(entry.at)} · {timeAgo(entry.at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
