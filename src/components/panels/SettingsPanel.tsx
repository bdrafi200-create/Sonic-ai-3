import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { PERF_COPY, type PerfMode } from '../../lib/perf';
import { exportSnapshot, importSnapshot, clearAll } from '../../lib/storage';
import { downloadText, prettyBytes } from '../../lib/util';
import { Badge, Button, Field, Icon, Input, Toggle } from '../ui';

export default function SettingsPanel() {
  const { state, set, patchSettings } = useApp();
  const { toast, confirm } = useSonic();
  const [companionStatus, setCompanionStatus] = useState<string>('');
  const [storage, setStorage] = useState<string>('');
  const importRef = useRef<HTMLInputElement>(null);
  const settings = state.settings;

  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((est) => setStorage(prettyBytes(est.usage ?? 0))).catch(() => setStorage(''));
    }
  }, [state.memories.length, state.messages.length]);

  const testCompanion = async () => {
    const url = (settings.companionUrl ?? '').replace(/\/+$/, '');
    if (!url) { setCompanionStatus('Add the companion URL first (it prints one when it starts).'); return; }
    setCompanionStatus('Checking…');
    try {
      const res = await fetch(`${url}/health`, { headers: settings.companionToken ? { 'x-sonic-token': settings.companionToken } : undefined });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json() as { ok?: boolean; platform?: string; actions?: string[] };
      setCompanionStatus(`Connected — ${data.platform ?? 'unknown platform'} · ${data.actions?.length ?? 0} allow-listed actions.`);
    } catch (err) {
      setCompanionStatus(`Not reachable: ${err instanceof Error ? err.message : 'unknown error'}`);
    }
  };

  return (
    <div className="space-y-5">
      <section>
        <h3 className="label mb-2">Performance</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(PERF_COPY) as PerfMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => patchSettings({ perfMode: mode })}
              aria-pressed={settings.perfMode === mode}
              className={`rounded-xl border p-3 text-left transition ${settings.perfMode === mode ? 'border-cyan-400/50 bg-cyan-400/10' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'}`}
            >
              <p className="text-sm font-medium text-slate-100">{PERF_COPY[mode].label}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{PERF_COPY[mode].detail}</p>
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Detected default: {state.settings.perfMode}. The 3D orb pauses when the tab is hidden.</p>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Field label="Theme">
          <div className="flex gap-2">
            {(['dark', 'light'] as const).map((theme) => (
              <Button key={theme} size="sm" variant={settings.theme === theme ? 'primary' : 'subtle'} onClick={() => patchSettings({ theme })}>
                <Icon name={theme === 'dark' ? 'moon' : 'sun'} className="h-3.5 w-3.5" />{theme === 'dark' ? 'Dark' : 'Light'}
              </Button>
            ))}
          </div>
        </Field>
        <Field label="Confirm sensitive actions" hint="Agent steps marked sensitive, deletions and restarts ask first.">
          <div className="flex items-center gap-2">
            <Toggle checked={settings.confirmSensitive} onChange={(next) => patchSettings({ confirmSensitive: next })} label="Confirm sensitive actions" />
            <span className="text-xs text-slate-400">{settings.confirmSensitive ? 'On' : 'Off'}</span>
          </div>
        </Field>
      </section>

      <section className="glass-soft p-3">
        <h3 className="label mb-2">Desktop companion (PC control)</h3>
        <p className="mb-2 text-[11px] leading-relaxed text-slate-500">
          A browser cannot control desktop apps. Run the companion in <span className="font-mono">desktop-companion/</span> — it prints a pairing token and only executes allow-listed actions.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Companion URL">
            <Input value={settings.companionUrl ?? ''} onChange={(e) => patchSettings({ companionUrl: e.target.value })} placeholder="http://127.0.0.1:7777" />
          </Field>
          <Field label="Pairing token">
            <Input type="password" value={settings.companionToken ?? ''} onChange={(e) => patchSettings({ companionToken: e.target.value })} placeholder="printed by the companion" />
          </Field>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="subtle" onClick={() => void testCompanion()}><Icon name="refresh" className="h-3.5 w-3.5" />Test connection</Button>
          {companionStatus && <span className="text-[11px] text-slate-400">{companionStatus}</span>}
        </div>
      </section>

      <section className="glass-soft p-3">
        <h3 className="label mb-2">Data</h3>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="subtle" onClick={() => downloadText(`sonic-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(exportSnapshot(), null, 2), 'application/json')}>
            <Icon name="download" className="h-3.5 w-3.5" />Export backup
          </Button>
          <Button size="sm" variant="subtle" onClick={() => importRef.current?.click()}>
            <Icon name="upload" className="h-3.5 w-3.5" />Restore backup
          </Button>
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try {
                const count = importSnapshot(JSON.parse(await file.text()));
                toast(`Restored ${count} sections. Reload to see everything.`, 'ok');
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Restore failed', 'error');
              }
            }}
          />
          <Button size="sm" variant="danger" onClick={async () => {
            if (!(await confirm('Delete all SONIC AI data on this device (memories, chats, tasks, keys, settings)? This cannot be undone.'))) return;
            clearAll();
            set((prev) => ({ ...prev, messages: [], memories: [], tasks: [], keys: [], reminders: [], activity: [], disabledSkills: [] }));
            toast('Local data cleared. Reload for a clean session.', 'ok');
          }}>
            <Icon name="trash" className="h-3.5 w-3.5" />Erase local data
          </Button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <Badge tone="info">local-first</Badge>
          <span>{storage ? `${storage} used in this browser` : 'storage estimate unavailable'}</span>
          <span>· {state.messages.length} messages · {state.memories.length} memories · {state.tasks.length} tasks</span>
        </div>
      </section>

      <section className="glass-soft p-3 text-[11px] leading-relaxed text-slate-500">
        <p className="mb-1 font-medium text-slate-300">Security</p>
        <p>API keys are encrypted with AES-256-GCM before they are written to storage. A browser has no OS keychain, so this protects against casual inspection, logs and exports — the Android build uses Keystore and the companion uses the OS keychain. Keys never appear in the exported backup.</p>
      </section>
    </div>
  );
}
