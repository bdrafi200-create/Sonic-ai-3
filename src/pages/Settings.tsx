import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, KeyRound, RotateCcw, Save, Settings as SettingsIcon, ShieldCheck, Upload, Volume2 } from 'lucide-react';
import { MODELS } from '../lib/ai/brain';
import { createGeminiProvider } from '../lib/ai/gemini';
import { getApiKey, maskKey, setApiKey } from '../lib/security/vault';
import { listVoices } from '../lib/voice/speech';
import { listMemories } from '../lib/memory/memoryStore';
import { listRecords, stores, putRecord } from '../lib/db';
import type { Conversation, MemoryRecord, ProjectRecord } from '../types';
import { useSettings } from '../store/useSettings';
import { useVault } from '../store/useVault';
import { useRuntime } from '../store/useRuntime';
import { useChatStore } from '../store/useChatStore';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { formatDateTime } from '../lib/format';
import { Badge, Button, Field, KeyValue, Panel, Select, Slider, TextInput, Toggle } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

function download(filename: string, content: string, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function SettingsPage() {
  const settings = useSettings();
  const hasKey = useVault((state) => state.hasKey);
  const persistence = useVault((state) => state.persistence);
  const updatedAt = useVault((state) => state.updatedAt);
  const refreshVault = useVault((state) => state.refresh);
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);
  const conversations = useChatStore((state) => state.conversations);
  const loadConversations = useChatStore((state) => state.load);
  const confirm = useConfirm();

  const [keyInput, setKeyInput] = useState('');
  const [keyPersistence, setKeyPersistence] = useState<'persistent' | 'session'>('persistent');
  const [masked, setMasked] = useState('not set');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    void getApiKey().then((key) => setMasked(maskKey(key)));
    void listVoices().then(setVoices);
  }, []);

  const saveKey = async () => {
    if (!keyInput.trim()) return;
    try {
      await setApiKey(keyInput, keyPersistence);
      setKeyInput('');
      await refreshVault();
      const stored = await getApiKey();
      setMasked(maskKey(stored));
      notify('API key saved', keyPersistence === 'session' ? 'Kept for this session only.' : 'Stored in this browser.', 'success');
      log('security', `API key saved (${keyPersistence})`);
      setTestResult(null);
    } catch (error) {
      notify('Could not save key', error instanceof Error ? error.message : 'Unknown error', 'error');
    }
  };

  const testKey = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const provider = createGeminiProvider(getApiKey);
      const result = await provider.chat({
        model: 'gemini-2.5-flash-lite',
        history: [{ role: 'user', text: 'Reply with exactly: OK' }],
        temperature: 0,
        maxTokens: 24,
      });
      setTestResult({ ok: true, message: `Key works — model replied: “${result.text.trim().slice(0, 60)}”` });
      log('ai', 'API key test succeeded');
    } catch (error) {
      setTestResult({ ok: false, message: error instanceof Error ? error.message : 'Test failed.' });
      log('ai', 'API key test failed', 'error');
    } finally {
      setTesting(false);
    }
  };

  const exportBackup = async () => {
    const [memories, projects] = await Promise.all([
      listMemories(),
      listRecords<ProjectRecord>(stores.projects),
    ]);
    const payload = {
      app: 'sonic-ai-ultimate',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: {
        model: settings.model,
        temperature: settings.temperature,
        maxOutputTokens: settings.maxOutputTokens,
        persona: settings.persona,
        customPersona: settings.customPersona,
        language: settings.language,
        voice: settings.voice,
        avatar: settings.avatar,
        demoMode: settings.demoMode,
        memoryEnabled: settings.memoryEnabled,
        confirmSensitive: settings.confirmSensitive,
        desktopNotifications: settings.desktopNotifications,
        requestsPerMinute: settings.requestsPerMinute,
      },
      memories,
      conversations,
      projects,
    };
    download(`sonic-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2));
    notify('Backup exported', 'The JSON file contains your data but never the API key.', 'success');
    log('security', 'Exported a local backup');
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        app?: string;
        settings?: Record<string, unknown>;
        memories?: MemoryRecord[];
        conversations?: Conversation[];
        projects?: ProjectRecord[];
      };
      if (parsed.app !== 'sonic-ai-ultimate') throw new Error('This file is not a SONIC backup.');
      const approved = await confirm(
        `Import ${parsed.memories?.length ?? 0} memories, ${parsed.conversations?.length ?? 0} conversations and ${parsed.projects?.length ?? 0} projects? Existing records with the same id are replaced.`,
        { title: 'Import backup', confirmLabel: 'Import' },
      );
      if (!approved) return;

      if (parsed.settings) {
        const incoming = parsed.settings as Record<string, unknown>;
        settings.update({
          model: typeof incoming.model === 'string' ? incoming.model : settings.model,
          temperature: typeof incoming.temperature === 'number' ? incoming.temperature : settings.temperature,
          maxOutputTokens: typeof incoming.maxOutputTokens === 'number' ? incoming.maxOutputTokens : settings.maxOutputTokens,
          persona: (incoming.persona as typeof settings.persona) ?? settings.persona,
          customPersona: typeof incoming.customPersona === 'string' ? incoming.customPersona : settings.customPersona,
          language: (incoming.language as typeof settings.language) ?? settings.language,
          demoMode: Boolean(incoming.demoMode),
          memoryEnabled: incoming.memoryEnabled !== false,
          confirmSensitive: incoming.confirmSensitive !== false,
          desktopNotifications: Boolean(incoming.desktopNotifications),
          requestsPerMinute: typeof incoming.requestsPerMinute === 'number' ? incoming.requestsPerMinute : settings.requestsPerMinute,
        });
        if (incoming.voice && typeof incoming.voice === 'object') settings.updateVoice(incoming.voice as typeof settings.voice);
        if (incoming.avatar && typeof incoming.avatar === 'object') settings.updateAvatar(incoming.avatar as typeof settings.avatar);
      }

      for (const memory of parsed.memories ?? []) {
        if (memory?.id && memory.text) await putRecord(stores.memories, memory);
      }
      for (const conversation of parsed.conversations ?? []) {
        if (conversation?.id && Array.isArray(conversation.messages)) await putRecord(stores.conversations, conversation);
      }
      for (const project of parsed.projects ?? []) {
        if (project?.id && project.name) await putRecord(stores.projects, project);
      }
      await loadConversations();
      notify('Backup imported', 'Local records were restored.', 'success');
      log('security', 'Imported a local backup');
    } catch (error) {
      notify('Import failed', error instanceof Error ? error.message : 'The file could not be read.', 'error');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  const resetSettings = async () => {
    const approved = await confirm('Reset all settings to defaults? Your memories and conversations are not touched.', {
      title: 'Reset settings',
      confirmLabel: 'Reset',
    });
    if (approved) {
      settings.reset();
      notify('Settings reset', 'Defaults restored.', 'success');
    }
  };

  return (
    <div>
      <PageHeader
        title="Settings Center"
        description="Provider, voice, privacy and backup. Nothing here requires an account or a paid plan."
        icon={<SettingsIcon size={18} />}
        actions={
          <>
            <Badge tone={hasKey ? 'mint' : 'coral'}>{hasKey ? 'key stored' : 'no key'}</Badge>
            <Badge tone={settings.demoMode ? 'plasma' : 'mute'}>{settings.demoMode ? 'demo mode' : 'live mode'}</Badge>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <KeyRound size={12} /> Gemini provider
          </h2>
          <div className="mb-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
            <KeyValue label="Stored key" value={<span className="font-mono">{masked}</span>} />
            <KeyValue label="Mode" value={persistence === 'session' ? 'Session only' : persistence === 'persistent' ? 'Persistent (IndexedDB)' : '—'} />
            <KeyValue label="Updated" value={updatedAt ? formatDateTime(updatedAt) : '—'} />
          </div>

          <Field
            label="Your Gemini API key"
            hint="Create a free key at aistudio.google.com/apikey. It is stored in this browser and sent only to Google's API."
          >
            <div className="flex gap-2">
              <TextInput
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={keyInput}
                onChange={(event) => setKeyInput(event.target.value)}
                placeholder={hasKey ? `Current: ${masked}` : 'AIza…'}
              />
              <Button variant="primary" onClick={() => void saveKey()} disabled={!keyInput.trim()}>
                <Save size={14} /> Save
              </Button>
            </div>
          </Field>

          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <Field label="Keep the key">
              <Select value={keyPersistence} onChange={(event) => setKeyPersistence(event.target.value as 'persistent' | 'session')}>
                <option value="persistent">In this browser (persists)</option>
                <option value="session">This session only</option>
              </Select>
            </Field>
            <div className="flex items-end">
              <Button variant="soft" className="w-full" onClick={() => void testKey()} disabled={!hasKey || testing}>
                {testing ? 'Testing…' : 'Test connection'}
              </Button>
            </div>
          </div>
          {testResult ? (
            <p className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] leading-relaxed ${testResult.ok ? 'border-mint/25 bg-mint/[0.06] text-mint' : 'border-coral/25 bg-coral/[0.06] text-coral'}`}>
              {testResult.message}
            </p>
          ) : null}
          <p className="mt-2 text-[10px] leading-relaxed text-mute/70">
            Get a free key at ai.google.dev. It stays in this browser; the server never sees it. Never paste a key into a shared machine
            you do not trust.
          </p>
        </Panel>

        <div className="space-y-3">
          <Panel className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
              <ShieldCheck size={12} /> Behaviour
            </h2>
            <Toggle
              label="Demo mode"
              hint="Simulated replies with no network call, clearly labelled. Useful before you add a key."
              checked={settings.demoMode}
              onChange={(demoMode) => settings.update({ demoMode })}
            />
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <Field label="Model">
                <Select value={settings.model} onChange={(event) => settings.update({ model: event.target.value })}>
                  {MODELS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Request pacing" hint="Local requests per minute.">
                <Select
                  value={String(settings.requestsPerMinute)}
                  onChange={(event) => settings.update({ requestsPerMinute: Number(event.target.value) })}
                >
                  {[6, 12, 20, 30].map((value) => (
                    <option key={value} value={value}>
                      {value}/min
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Slider label="Temperature" min={0} max={1.2} step={0.05} value={settings.temperature} onChange={(temperature) => settings.update({ temperature })} format={(value) => value.toFixed(2)} />
            <Slider label="Max output tokens" min={512} max={8192} step={256} value={settings.maxOutputTokens} onChange={(maxOutputTokens) => settings.update({ maxOutputTokens })} format={(value) => String(value)} />
          </Panel>

          <Panel className="p-4 sm:p-5">
            <h2 className="mb-3 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
              <Volume2 size={12} /> Voice
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Language">
                <Select value={settings.voice.lang} onChange={(event) => settings.updateVoice({ lang: event.target.value as 'en-US' | 'bn-BD' })}>
                  <option value="en-US">English (en-US)</option>
                  <option value="bn-BD">বাংলা (bn-BD)</option>
                </Select>
              </Field>
              <Field label="System voice">
                <Select
                  value={settings.voice.voiceURI ?? ''}
                  onChange={(event) => settings.updateVoice({ voiceURI: event.target.value || null })}
                >
                  <option value="">Default for language</option>
                  {voices
                    .filter((voice) => voice.lang.toLowerCase().startsWith(settings.voice.lang.slice(0, 2).toLowerCase()))
                    .map((voice) => (
                      <option key={voice.voiceURI} value={voice.voiceURI}>
                        {voice.name}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>
            <Slider label="Rate" min={0.6} max={1.6} step={0.05} value={settings.voice.rate} onChange={(rate) => settings.updateVoice({ rate })} format={(value) => `${value.toFixed(2)}×`} />
            <Slider label="Pitch" min={0.6} max={1.4} step={0.05} value={settings.voice.pitch} onChange={(pitch) => settings.updateVoice({ pitch })} format={(value) => value.toFixed(2)} />
            <Toggle
              label="Speak replies aloud"
              hint="Only when this tab is open; stop any time in the assistant."
              checked={settings.voice.autoSpeak}
              onChange={(autoSpeak) => settings.updateVoice({ autoSpeak })}
            />
            <p className="mt-1 text-[10px] text-mute/70">{voices.length} system voices detected.</p>
          </Panel>
        </div>

        <Panel className="p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <ShieldCheck size={12} /> Privacy
          </h2>
          <Toggle
            label="Use long-term memory"
            hint="When off, saved memories are not added to the model context."
            checked={settings.memoryEnabled}
            onChange={(memoryEnabled) => settings.update({ memoryEnabled })}
          />
          <Toggle
            label="Confirm sensitive actions"
            hint="Recommended. When off, the agent skips sensitive steps instead of running them; manual skill runs still ask."
            checked={settings.confirmSensitive}
            onChange={(confirmSensitive) => settings.update({ confirmSensitive })}
          />
          <Toggle
            label="Desktop notifications"
            hint="Optional system alerts when an agent run finishes."
            checked={settings.desktopNotifications}
            onChange={async (desktopNotifications) => {
              if (desktopNotifications && 'Notification' in window && Notification.permission !== 'granted') {
                const result = await Notification.requestPermission();
                if (result !== 'granted') {
                  notify('Notifications blocked', 'The browser refused notification permission.', 'warn');
                  return;
                }
              }
              settings.update({ desktopNotifications });
            }}
          />
          <div className="mt-2 flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
            <span className="text-[11px] text-mute">Full permission report</span>
            <Link to="/devices" className="text-[11px] font-semibold text-aqua hover:underline">
              Open devices
            </Link>
          </div>
        </Panel>

        <Panel className="p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <Download size={12} /> Backup & recovery
          </h2>
          <p className="mb-2 text-[11px] leading-relaxed text-mute">
            Export settings, memories, conversations and projects as one JSON file. The API key is never included.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="primary" onClick={() => void exportBackup()}>
              <Download size={12} /> Export backup
            </Button>
            <input
              ref={importRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => void importBackup(event.target.files?.[0])}
            />
            <Button size="sm" variant="soft" onClick={() => importRef.current?.click()}>
              <Upload size={12} /> Import backup
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void resetSettings()}>
              <RotateCcw size={11} /> Reset settings
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-mute/70">
            {conversations.length} conversations, plus memories and projects, are included. The API key is never exported.
          </p>
        </Panel>

        <Panel className="p-4 sm:p-5">
          <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">About & limits</h2>
          <div className="space-y-1.5 text-[11px] leading-relaxed text-mute">
            <p className="text-ink">SONIC AI ULTIMATE · web client v1.0</p>
            <p>React + TypeScript + Vite, Three.js avatar, local IndexedDB storage, Gemini API with your own key.</p>
            <p className="text-mute/80">
              Not possible in a browser, and not claimed: launching other apps, reading your screen, Accessibility automation, mouse
              injection, background listening, and building an Android APK or desktop installer in this environment.
            </p>
            <p className="text-mute/80">
              Speech recognition availability depends on the browser; image generation depends on your key's model access; web search
              opens a tab instead of scraping.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Link to="/security">
              <Button size="sm" variant="soft">
                <ShieldCheck size={12} /> Security center
              </Button>
            </Link>
            <Link to="/devices">
              <Button size="sm" variant="soft">
                Capability report
              </Button>
            </Link>
            <Button size="sm" variant="ghost" onClick={() => void resetSettings()}>
              <RotateCcw size={12} /> Reset settings
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
