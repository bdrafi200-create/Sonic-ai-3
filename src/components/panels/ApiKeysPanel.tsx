import { useEffect, useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { decryptSecret, encryptSecret, maskSecret } from '../../lib/crypto';
import { listModelsFor, testEntry, DEFAULT_MODEL } from '../../lib/ai/router';
import { newId, formatRelative } from '../../lib/util';
import type { ApiKeyEntry, ProviderId } from '../../lib/types';
import { Badge, Button, Field, Icon, Input, Select } from '../ui';

interface ModelOption { id: string; displayName: string }

export default function ApiKeysPanel() {
  const { state, set, patchSettings } = useApp();
  const { toast, confirm } = useSonic();
  const [provider, setProvider] = useState<ProviderId>('gemini');
  const [label, setLabel] = useState('My Gemini key');
  const [keyValue, setKeyValue] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [masks, setMasks] = useState<Record<string, string>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const [models, setModels] = useState<Record<string, ModelOption[]>>({});
  const [modelError, setModelError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const entry of state.keys) {
        try { next[entry.id] = maskSecret(await decryptSecret(entry.encrypted)); } catch { next[entry.id] = 'unreadable'; }
      }
      if (!cancelled) setMasks(next);
    })();
    return () => { cancelled = true; };
  }, [state.keys]);

  const save = async () => {
    if (!keyValue.trim() && provider === 'gemini') { toast('Paste your API key first.', 'warn'); return; }
    const encrypted = await encryptSecret(keyValue.trim());
    const entry: ApiKeyEntry = {
      id: newId('key'),
      provider,
      label: label.trim() || (provider === 'gemini' ? 'Gemini key' : 'OpenAI-compatible key'),
      encrypted,
      baseUrl: provider === 'openai' ? (baseUrl.trim() || undefined) : undefined,
      model: DEFAULT_MODEL[provider],
      createdAt: Date.now(),
    };
    set((prev) => ({ ...prev, keys: [entry, ...prev.keys], settings: { ...prev.settings, selectedProviderId: entry.id, selectedModel: entry.model } }));
    setKeyValue('');
    toast('Key stored encrypted on this device', 'ok');
  };

  const test = async (entry: ApiKeyEntry) => {
    setTesting(entry.id);
    try {
      const key = await decryptSecret(entry.encrypted);
      const result = await testEntry(entry, key);
      set((prev) => ({ ...prev, keys: prev.keys.map((k) => (k.id === entry.id ? { ...k, lastTest: { ok: result.ok, message: result.message, at: Date.now() } } : k)) }));
      toast(result.message, result.ok ? 'ok' : 'error');
      if (result.ok) {
        const list = await listModelsFor(entry, key);
        setModels((prev) => ({ ...prev, [entry.id]: list.slice(0, 60) }));
        setModelError('');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Test failed', 'error');
    } finally {
      setTesting(null);
    }
  };

  const loadModels = async (entry: ApiKeyEntry) => {
    try {
      const key = await decryptSecret(entry.encrypted);
      const list = await listModelsFor(entry, key);
      setModels((prev) => ({ ...prev, [entry.id]: list.slice(0, 60) }));
      setModelError('');
    } catch (err) {
      setModelError(err instanceof Error ? err.message : 'Could not list models');
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-soft p-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Provider">
            <Select value={provider} onChange={(e) => { const p = e.target.value as ProviderId; setProvider(p); setLabel(p === 'gemini' ? 'My Gemini key' : 'My OpenAI-compatible key'); }}>
              <option value="gemini">Google Gemini (free tier)</option>
              <option value="openai">OpenAI-compatible (incl. local LLMs)</option>
            </Select>
          </Field>
          <Field label="Label">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Personal Gemini" />
          </Field>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Field label="API key" hint="Stored encrypted in this browser only. Never sent anywhere except the provider you choose.">
            <Input type="password" value={keyValue} onChange={(e) => setKeyValue(e.target.value)} placeholder={provider === 'gemini' ? 'AIza…' : 'sk-… (optional for local)'} autoComplete="off" />
          </Field>
          {provider === 'openai' && (
            <Field label="Base URL" hint="Point this at a local server such as http://127.0.0.1:11434/v1 for Ollama.">
              <Input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.openai.com/v1" />
            </Field>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">
            Gemini keys: <a className="text-cyan-300 underline decoration-cyan-400/40" href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/app/apikey</a> (free tier, no card).
          </p>
          <Button variant="primary" size="sm" onClick={() => void save()} disabled={provider === 'gemini' && !keyValue.trim()}>
            <Icon name="plus" className="h-3.5 w-3.5" />Add key
          </Button>
        </div>
      </div>

      {state.keys.length === 0 ? (
        <p className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-[12px] text-amber-200">
          No provider configured. Without a key, chat replies are unavailable — SONIC will say so instead of faking an answer. Everything else (commands, memory, documents, voice, agent planning without AI) still runs locally.
        </p>
      ) : (
        <ul className="space-y-2">
          {state.keys.map((entry) => {
            const active = state.settings.selectedProviderId === entry.id;
            return (
              <li key={entry.id} className={`glass-soft p-3 ${active ? 'border-cyan-400/40' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium text-slate-100">{entry.label}</p>
                      <Badge tone="info">{entry.provider}</Badge>
                      {active && <Badge tone="ok" dot>active</Badge>}
                      {entry.lastTest && <Badge tone={entry.lastTest.ok ? 'ok' : 'error'}>{entry.lastTest.ok ? 'tested ok' : 'test failed'}</Badge>}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">{masks[entry.id] ?? '••••••••'}</p>
                    {entry.baseUrl && <p className="font-mono text-[10px] text-slate-500">{entry.baseUrl}</p>}
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      added {formatRelative(entry.createdAt)}{entry.lastTest ? ` · ${entry.lastTest.message}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {!active && <Button size="sm" variant="subtle" onClick={() => patchSettings({ selectedProviderId: entry.id, selectedModel: entry.model })}>Use</Button>}
                    <Button size="sm" variant="ghost" onClick={() => void test(entry)} disabled={testing === entry.id}>
                      <Icon name="refresh" className={`h-3.5 w-3.5 ${testing === entry.id ? 'animate-spin' : ''}`} />Test
                    </Button>
                    <Button size="sm" variant="ghost" aria-label="Delete key" onClick={async () => {
                      if (!(await confirm(`Delete the key "${entry.label}"?`))) return;
                      set((prev) => ({ ...prev, keys: prev.keys.filter((k) => k.id !== entry.id) }));
                    }}><Icon name="trash" className="h-3.5 w-3.5" /></Button>
                  </div>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                  <Field label="Model">
                    <Select
                      value={active ? (state.settings.selectedModel ?? entry.model ?? '') : (entry.model ?? '')}
                      onChange={(e) => {
                        const value = e.target.value;
                        set((prev) => ({
                          ...prev,
                          keys: prev.keys.map((k) => (k.id === entry.id ? { ...k, model: value } : k)),
                          settings: active ? { ...prev.settings, selectedModel: value } : prev.settings,
                        }));
                      }}
                    >
                      {!models[entry.id]?.length && <option value={entry.model ?? DEFAULT_MODEL[entry.provider]}>{entry.model ?? DEFAULT_MODEL[entry.provider]}</option>}
                      {(models[entry.id] ?? []).map((m) => <option key={m.id} value={m.id}>{m.displayName}</option>)}
                    </Select>
                  </Field>
                  <Button size="sm" variant="subtle" onClick={() => void loadModels(entry)}>Load models</Button>
                </div>
                {modelError && <p className="mt-1 text-[11px] text-rose-300">{modelError}</p>}
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-[11px] leading-relaxed text-slate-500">
        Requests go straight from this browser to the provider. If the free quota runs out the provider returns 429 and SONIC stops and reports it — it never switches to a paid tier.
      </p>
    </div>
  );
}
