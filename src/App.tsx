import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header';
import CenterStage from './components/CenterStage';
import VoicePanel from './components/VoicePanel';
import WorldPulse from './components/WorldPulse';
import BottomNav from './components/BottomNav';
import { Button, Icon, Modal } from './components/ui';
import { useApp } from './lib/store';
import { SonicProvider, type SonicApi } from './lib/sonicApi';
import { ask as askAssistant } from './lib/ai/assistant';
import { routeGenerate, testEntry } from './lib/ai/router';
import { AIError } from './lib/ai/errors';
import { decryptSecret } from './lib/crypto';
import { createMemory, exportMemories } from './lib/memory';
import { createReminder, dueReminders, nextOccurrence } from './lib/reminders';
import { skillById, type SkillContext, type SkillResult } from './lib/skills/registry';
import { planTask, makeTask, runTask } from './lib/agent/engine';
import { handleInput, type CommandContext } from './lib/commands/executor';
import { SpeechController, recognitionLang, speakText, speechSupport, stopSpeech } from './lib/voice';
import { detectPerfMode } from './lib/perf';
import { moodForState, moodForText } from './lib/personality';
import { exportSnapshot } from './lib/storage';
import { downloadText, newId, openExternal } from './lib/util';
import type { AgentTask, Attachment, AvatarState, MemoryCategory, PanelId } from './lib/types';
import MemoryPanel from './components/panels/MemoryPanel';
import SkillsPanel from './components/panels/SkillsPanel';
import CharacterPanel from './components/panels/CharacterPanel';
import SettingsPanel from './components/panels/SettingsPanel';
import ApiKeysPanel from './components/panels/ApiKeysPanel';
import PermissionsPanel from './components/panels/PermissionsPanel';
import VisualHubPanel from './components/panels/VisualHubPanel';
import AgentsPanel from './components/panels/AgentsPanel';
import DevStudioPanel from './components/panels/DevStudioPanel';
import DocsPanel from './components/panels/DocsPanel';
import RemindersPanel from './components/panels/RemindersPanel';
import AboutPanel from './components/panels/AboutPanel';
import GesturePanel from './components/panels/GesturePanel';

const PANEL_META: Record<Exclude<PanelId, null>, { title: string; icon: string; wide?: boolean }> = {
  memory: { title: 'Memory', icon: 'memory' },
  skills: { title: 'Skills', icon: 'skills', wide: true },
  character: { title: 'Character', icon: 'character' },
  settings: { title: 'Settings', icon: 'settings' },
  visual: { title: 'Visual Hub', icon: 'grid', wide: true },
  agents: { title: 'Agents', icon: 'cpu', wide: true },
  documents: { title: 'Documents', icon: 'doc', wide: true },
  developer: { title: 'Developer Studio', icon: 'code', wide: true },
  keys: { title: 'API Keys', icon: 'key' },
  permissions: { title: 'Permission Center', icon: 'shield', wide: true },
  reminders: { title: 'Reminders', icon: 'bell' },
  world: { title: 'World Pulse', icon: 'globe', wide: true },
  about: { title: 'About & Commands', icon: 'sparkles', wide: true },
  gesture: { title: 'Gesture Control', icon: 'layers' },
};

interface Toast { id: string; message: string; tone: 'info' | 'ok' | 'warn' | 'error' }
interface ConfirmState { message: string; resolve: (value: boolean) => void }

export default function App() {
  const app = useApp();
  const { state, set, pushMessage, setAvatar, setMood, log, patchSettings } = app;

  const stateRef = useRef(state);
  stateRef.current = state;

  const [panel, setPanel] = useState<PanelId>(null);
  const [chatTab, setChatTab] = useState<'voice' | 'chat'>('voice');
  const [voiceOverlay, setVoiceOverlay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [draft, setDraft] = useState<{ text: string; token: number }>({ text: '', token: 0 });

  const abortRef = useRef<AbortController | null>(null);
  const controllerRef = useRef(new SpeechController());
  const taskStore = useRef<Map<string, AgentTask>>(new Map());
  const support = useMemo(() => speechSupport(), []);
  const sendRef = useRef<(text: string) => void>(() => {});

  const openPanel = useCallback((next: PanelId) => setPanel(next), []);
  const closePanel = useCallback(() => setPanel(null), []);

  const toast = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = newId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const confirm = useCallback((message: string) => new Promise<boolean>((resolve) => {
    setConfirmState({ message, resolve });
  }), []);

  const settleConfirm = (value: boolean) => {
    confirmState?.resolve(value);
    setConfirmState(null);
  };

  const speak = useCallback((text: string) => {
    if (stateRef.current.settings.muted || !text.trim()) return;
    const settings = stateRef.current.settings;
    setSpeaking(true);
    setAvatar('speaking');
    setMood(moodForText(text));
    speakText(text, {
      lang: settings.language === 'bn' ? 'bn-BD' : settings.language === 'en' ? 'en-US' : undefined,
      rate: settings.rate,
      voiceURI: settings.voiceURI,
    })
      .catch((err) => {
        const message = err instanceof Error ? err.message : 'Speech failed.';
        log('voice', message, false);
      })
      .finally(() => {
        setSpeaking(false);
        setAvatar('idle');
        setMood('calm');
        // Continuous conversation: reopen the microphone once SONIC has finished.
        if (stateRef.current.settings.continuousMode && !stateRef.current.settings.muted) {
          startListeningRef.current();
        }
      });
  }, [log, setAvatar, setMood]);

  const runAI = useCallback(async (
    prompt: string,
    opts?: { system?: string; json?: boolean; images?: { mimeType: string; data: string }[] },
  ): Promise<string> => {
    const current = stateRef.current;
    setAvatar('thinking');
    try {
      const result = await routeGenerate({
        keys: current.keys,
        settings: current.settings,
        system: opts?.system,
        messages: [{ role: 'user', text: prompt, images: opts?.images }],
        json: opts?.json,
        needVision: Boolean(opts?.images?.length),
      });
      setAvatar('idle');
      return result.text;
    } catch (err) {
      setAvatar('error');
      throw err;
    }
  }, [setAvatar]);

  const reply = useCallback(async (text: string, attachments?: Attachment[]) => {
    const current = stateRef.current;
    setBusy(true);
    setAvatar('thinking');
    setMood('thoughtful');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const result = await askAssistant({
        text: text || 'Describe the attached image.',
        attachments,
        history: current.messages,
        memories: current.memories,
        keys: current.keys,
        settings: current.settings,
        signal: controller.signal,
      });
      pushMessage({ role: 'assistant', text: result.text, provider: result.provider, model: result.model });
      log('ai', `${result.provider} · ${result.model}`, true);
      setAvatar('success');
      setMood(moodForText(result.text));
      if (!current.settings.muted) speak(result.text);
      else setTimeout(() => setAvatar('idle'), 1400);
    } catch (err) {
      const e = err instanceof AIError ? err : new AIError(err instanceof Error ? err.message : 'The request failed.');
      const message = e.hint ? `${e.message}\n\n${e.hint}` : e.message;
      pushMessage({ role: 'assistant', text: message, error: true });
      log('ai', e.message, false);
      setAvatar(e.code === 'aborted' ? 'idle' : 'error');
      setMood(e.code === 'aborted' ? 'calm' : 'sad');
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }, [log, pushMessage, setAvatar, setMood, speak]);

  const saveMemory = useCallback((title: string, content: string, category?: MemoryCategory) => {
    const entry = createMemory({ title, content, category });
    set((prev) => ({ ...prev, memories: [entry, ...prev.memories] }));
    log('memory', `Saved: ${entry.title}`);
    return entry.id;
  }, [log, set]);

  const addReminder = useCallback((text: string, at: number, repeat: 'none' | 'daily' | 'weekly') => {
    const reminder = createReminder(text, at, repeat);
    set((prev) => ({ ...prev, reminders: [reminder, ...prev.reminders] }));
    log('reminder', `Scheduled: ${text}`);
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
  }, [log, set]);

  const runSkill = useCallback(async (id: string, args: Record<string, unknown>): Promise<SkillResult> => {
    const skill = skillById(id);
    if (!skill) return { ok: false, output: '', verified: false, error: `Skill "${id}" is not registered.` };
    if (stateRef.current.disabledSkills?.includes(id)) {
      return { ok: false, output: '', verified: false, error: `Skill "${id}" is disabled in Skills.` };
    }
    try {
      return await skill.run(args, skillCtxRef.current);
    } catch (err) {
      return { ok: false, output: '', verified: false, error: err instanceof Error ? err.message : String(err) };
    }
  }, []);

  const skillCtxRef = useRef<SkillContext>(null as unknown as SkillContext);
  skillCtxRef.current = {
    get state() { return stateRef.current; },
    ai: runAI,
    speak,
    openPanel,
    log,
    saveMemory,
    addReminder,
    openUrl: openExternal,
    clipboard: async (text: string) => {
      try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
    },
    share: async (text: string) => {
      if (!navigator.share) return false;
      try { await navigator.share({ text }); return true; } catch { return false; }
    },
    companion: async (action: string, args?: Record<string, unknown>) => {
      const base = stateRef.current.settings.companionUrl?.replace(/\/+$/, '');
      const token = stateRef.current.settings.companionToken;
      if (!base || !token) return { ok: false, output: 'No desktop companion is paired. Set its URL and pairing token in Settings.' };
      try {
        const res = await fetch(`${base}/command`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-sonic-token': token },
          body: JSON.stringify({ action, args: args ?? {} }),
        });
        const data = await res.json() as { ok?: boolean; output?: string; error?: string };
        return { ok: Boolean(data.ok), output: data.output ?? data.error ?? `HTTP ${res.status}` };
      } catch (err) {
        return { ok: false, output: err instanceof Error ? err.message : 'The companion did not respond.' };
      }
    },
    confirm,
  };

  const updateTask = useCallback((id: string, updater: (task: AgentTask) => AgentTask) => {
    const current = taskStore.current.get(id) ?? stateRef.current.tasks.find((t) => t.id === id);
    if (!current) return;
    const next = updater(current);
    taskStore.current.set(id, next);
    set((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === id ? next : t)) }));
  }, [set]);

  const runTaskById = useCallback(async (id: string) => {
    await runTask(id, {
      ctx: skillCtxRef.current,
      getTask: (taskId) => taskStore.current.get(taskId) ?? stateRef.current.tasks.find((t) => t.id === taskId),
      updateTask,
      setAvatar,
    });
  }, [setAvatar, updateTask]);

  const planAndRun = useCallback(async (request: string) => {
    setBusy(true);
    setAvatar('thinking');
    try {
      const plan = await planTask(request, skillCtxRef.current);
      const task = makeTask(request, plan);
      taskStore.current.set(task.id, task);
      set((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
      toast(`Planned ${task.steps.length} step(s)`, 'ok');
      setBusy(false);
      await runTaskById(task.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The task could not be planned.';
      pushMessage({ role: 'assistant', text: `Task planning failed: ${message}`, error: true });
      toast(message, 'error');
      setAvatar('error');
      setBusy(false);
    }
  }, [pushMessage, runTaskById, set, setAvatar, toast]);

  const createWebsite = useCallback(async (description: string) => {
    setBusy(true);
    setAvatar('thinking');
    try {
      const code = await runAI(
        `Create a complete, responsive single-file website for: ${description}. Return only the HTML document (inline CSS and JS), no markdown fences.`,
        { system: 'You are a senior front-end engineer. Output a single self-contained HTML file. No commentary, no code fences.' },
      );
      const html = code.replace(/^\s*```(?:html)?/i, '').replace(/```\s*$/i, '').trim();
      localStorage.setItem('sonic.v1.devCode', html);
      openPanel('developer');
      toast('Draft written into the sandboxed editor', 'ok');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'The draft could not be generated.', 'error');
    } finally {
      setBusy(false);
      setAvatar('idle');
    }
  }, [openPanel, runAI, setAvatar, toast]);

  const exportData = useCallback((format: string) => {
    const current = stateRef.current;
    const stamp = new Date().toISOString().slice(0, 10);
    const kind = format.toLowerCase();
    if (kind.includes('memor')) {
      downloadText(`sonic-memory-${stamp}.json`, exportMemories(current.memories), 'application/json');
      return;
    }
    if (kind.includes('chat') || kind.includes('conversation')) {
      const text = current.messages.map((m) => `[${new Date(m.at).toISOString()}] ${m.role}: ${m.text}`).join('\n');
      downloadText(`sonic-conversation-${stamp}.txt`, text || 'No messages yet.');
      return;
    }
    downloadText(`sonic-backup-${stamp}.json`, JSON.stringify(exportSnapshot(), null, 2), 'application/json');
  }, []);

  const testKey = useCallback(async () => {
    const current = stateRef.current;
    const entry = current.keys.find((k) => k.id === current.settings.selectedProviderId) ?? current.keys[0];
    if (!entry) return 'No API key is configured. Add one first.';
    try {
      const key = await decryptSecret(entry.encrypted);
      const result = await testEntry(entry, key);
      set((prev) => ({
        ...prev,
        keys: prev.keys.map((k) => (k.id === entry.id ? { ...k, lastTest: { ok: result.ok, message: result.message, at: Date.now() } } : k)),
      }));
      log('api', `${entry.label}: ${result.ok ? 'ok' : 'failed'}`, result.ok);
      return result.message;
    } catch (err) {
      return err instanceof Error ? err.message : 'The key could not be read.';
    }
  }, [log, set]);

  const captureScreen = useCallback(async () => {
    const media = navigator.mediaDevices as MediaDevices & { getDisplayMedia?: (c: DisplayMediaStreamOptions) => Promise<MediaStream> };
    if (!media?.getDisplayMedia) return 'Screen capture is not available in this browser.';
    try {
      const stream = await media.getDisplayMedia({ video: true });
      const track = stream.getVideoTracks()[0];
      const video = document.createElement('video');
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise((resolve) => setTimeout(resolve, 250));
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is unavailable.');
      ctx.drawImage(video, 0, 0);
      track.stop();
      stream.getTracks().forEach((t) => t.stop());
      const dataUrl = canvas.toDataURL('image/png');
      localStorage.setItem('sonic.v1.lastCapture', dataUrl);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `sonic-capture-${Date.now()}.png`;
      link.click();
      log('device', `Screen captured ${canvas.width}×${canvas.height}`);
      return `Captured ${canvas.width}×${canvas.height} and saved the PNG to your downloads. It is also in Visual Hub for analysis.`;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Screen capture was cancelled.';
      return `Screen capture failed: ${message}`;
    }
  }, [log]);

  const share = useCallback(async (text: string) => {
    if (!navigator.share) return false;
    try { await navigator.share({ text }); return true; } catch { return false; }
  }, []);

  const sendMessage = useCallback(async (text: string, attachments?: Attachment[]) => {
    const trimmed = text.trim();
    if (!trimmed && !attachments?.length) return;
    if (stateRef.current.avatar === 'resting') { setAvatar('idle'); setMood('calm'); }
    pushMessage({ role: 'user', text: trimmed, attachments });
    const handled = await handleInput(trimmed, commandCtxRef.current);
    if (!handled) await reply(trimmed, attachments);
  }, [pushMessage, reply]);

  sendRef.current = (text: string) => { void sendMessage(text); };

  const commandCtxRef = useRef<CommandContext>(null as unknown as CommandContext);
  commandCtxRef.current = {
    get state() { return stateRef.current; },
    set,
    pushMessage,
    log,
    setAvatar,
    setMood,
    patchSettings,
    openPanel,
    speak,
    stopSpeaking: () => { stopSpeech(); setSpeaking(false); setAvatar('idle'); },
    startListening: () => startListeningRef.current(),
    stopListening: () => { controllerRef.current.stop(); setListening(false); setAvatar('idle'); },
    sendToAI: (text: string) => reply(text),
    createTask: (request: string) => planAndRun(request),
    runTask: (id: string) => runTaskById(id),
    addReminder,
    confirm,
    clearConversation: () => set((prev) => ({ ...prev, messages: [] })),
    exportData,
    saveMemory,
    runSkill,
    testKey,
    share,
    captureScreen,
    createWebsite,
  };

  const startListeningRef = useRef<() => void>(() => {});
  startListeningRef.current = () => {
    const settings = stateRef.current.settings;
    // Barge-in: speaking stops the moment the user opens the microphone.
    stopSpeech();
    setSpeaking(false);
    const started = controllerRef.current.start({
      lang: recognitionLang(settings.language),
      onInterim: setInterim,
      onFinal: (text) => {
        setInterim('');
        setAvatar('idle');
        if (text.trim()) {
          setMood('thoughtful');
          sendRef.current(text.trim());
        }
      },
      onError: (message) => {
        setInterim('');
        setListening(false);
        setAvatar('idle');
        setMood('sad');
        toast(message, 'warn');
        log('voice', message, false);
      },
      onStart: () => { setListening(true); setAvatar('listening'); setMood('curious'); },
      onEnd: () => { setListening(false); setAvatar('idle'); setMood('calm'); },
    });
    if (!started) setListening(false);
  };

  // Theme
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('light', state.settings.theme === 'light');
    root.classList.toggle('dark', state.settings.theme !== 'light');
  }, [state.settings.theme]);

  // Drift into the resting expression after a quiet minute.
  useEffect(() => {
    if (busy || listening || speaking) return;
    const timer = setTimeout(() => {
      setAvatar('resting');
      setMood('resting');
    }, 90000);
    return () => clearTimeout(timer);
  }, [state.messages.length, busy, listening, speaking, setAvatar, setMood]);

  // First-run performance detection
  useEffect(() => {
    if (!localStorage.getItem('sonic.v1.perfDetected')) {
      patchSettings({ perfMode: detectPerfMode() });
      localStorage.setItem('sonic.v1.perfDetected', '1');
    }
  }, [patchSettings]);

  // Reminder scheduler
  useEffect(() => {
    const tick = () => {
      const current = stateRef.current;
      const due = dueReminders(current.reminders, Date.now());
      if (!due.length) return;
      due.forEach((reminder) => {
        if ('Notification' in window && Notification.permission === 'granted') {
          try { new Notification('SONIC AI reminder', { body: reminder.text }); } catch { /* ignore */ }
        }
        toast(`Reminder: ${reminder.text}`, 'info');
        speak(reminder.text);
      });
      set((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => {
          if (!due.some((d) => d.id === r.id)) return r;
          if (r.repeat === 'none') return { ...r, enabled: false, firedAt: Date.now() };
          return { ...r, firedAt: Date.now(), at: nextOccurrence(r, Date.now() + 1000) };
        }),
      }));
      log('reminder', `Fired ${due.length} reminder(s)`);
    };
    const timer = setInterval(tick, 15000);
    tick();
    return () => clearInterval(timer);
  }, [log, set, speak, toast]);

  const voiceApi = {
    listening,
    interim,
    speaking,
    support,
    start: () => startListeningRef.current(),
    stop: () => { controllerRef.current.stop(); setListening(false); setAvatar('idle'); },
    stopSpeaking: () => { stopSpeech(); setSpeaking(false); setAvatar('idle'); },
    speak,
  };

  const api: SonicApi = {
    runAI,
    ask: sendMessage,
    openPanel,
    closePanel,
    speak,
    confirm,
    toast,
    runSkill,
    planAndRun,
    runTask: runTaskById,
    createWebsite,
    captureScreen,
    share,
    saveMemory,
    addReminder,
    exportData,
    testKey,
    busy,
    cancelRequest: () => { abortRef.current?.abort(); setBusy(false); setAvatar('idle'); },
    voice: voiceApi,
  };

  const renderPanel = () => {
    switch (panel) {
      case 'memory': return <MemoryPanel />;
      case 'skills': return <SkillsPanel />;
      case 'character': return <CharacterPanel />;
      case 'settings': return <SettingsPanel />;
      case 'visual': return <VisualHubPanel />;
      case 'agents': return <AgentsPanel />;
      case 'documents': return <DocsPanel />;
      case 'developer': return <DevStudioPanel />;
      case 'keys': return <ApiKeysPanel />;
      case 'permissions': return <PermissionsPanel />;
      case 'reminders': return <RemindersPanel />;
      case 'world': return <div className="h-[70vh]"><WorldPulse onOpen={openPanel} /></div>;
      case 'about': return <AboutPanel />;
      case 'gesture': return <GesturePanel />;
      default: return null;
    }
  };

  const meta = panel ? PANEL_META[panel] : null;

  return (
    <SonicProvider value={api}>
      <div className="flex min-h-screen flex-col">
        <Header onOpen={openPanel} />

        <main className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col gap-3 px-3 py-3 pb-24 sm:px-4 md:pb-3 lg:grid lg:grid-cols-[280px_minmax(0,1fr)_380px] lg:items-start">
          <aside className="hidden h-[calc(100vh-92px)] min-h-0 lg:sticky lg:top-[68px] lg:block">
            <WorldPulse onOpen={openPanel} />
          </aside>

          <div className="min-w-0">
            <CenterStage onOpen={openPanel} onPrompt={(text) => { setDraft({ text, token: Date.now() }); setChatTab('chat'); setVoiceOverlay(true); }} />
          </div>

          <aside className="hidden h-[calc(100vh-92px)] min-h-0 lg:sticky lg:top-[68px] lg:block">
            <VoicePanel tab={chatTab} onTab={setChatTab} draft={draft} />
          </aside>

          <div className="lg:hidden">
            <div className="h-[62vh] min-h-[420px]">
              <VoicePanel tab={chatTab} onTab={setChatTab} draft={draft} />
            </div>
          </div>
        </main>

        <div className="md:hidden">
          <BottomNav
            active={panel}
            onSelect={(next) => {
              if (next === 'documents') { setVoiceOverlay(true); return; }
              openPanel(next);
            }}
          />
        </div>

        <Modal open={Boolean(panel)} onClose={closePanel} title={meta?.title ?? ''} icon={meta?.icon} wide={meta?.wide}>
          {renderPanel()}
        </Modal>

        {voiceOverlay && (
          <div className="fixed inset-0 z-50 flex flex-col bg-abyss/95 p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display text-sm uppercase tracking-[0.2em] text-slate-200">Voice interface</p>
              <Button size="sm" variant="ghost" onClick={() => setVoiceOverlay(false)} aria-label="Close voice interface">
                <Icon name="close" />
              </Button>
            </div>
            <div className="min-h-0 flex-1">
              <VoicePanel tab="voice" onTab={setChatTab} draft={draft} />
            </div>
          </div>
        )}

        {confirmState && (
          <Modal open onClose={() => settleConfirm(false)} title="Confirm action" icon="shield">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{confirmState.message}</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="subtle" onClick={() => settleConfirm(false)}>Cancel</Button>
              <Button variant="primary" onClick={() => settleConfirm(true)}>Allow</Button>
            </div>
          </Modal>
        )}

        <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(340px,90vw)] flex-col gap-2">
          {toasts.map((t) => (
            <div key={t.id} className={`pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2 text-[12px] shadow-lg backdrop-blur-xl ${t.tone === 'error' ? 'border-rose-400/30 bg-rose-500/15 text-rose-100' : t.tone === 'warn' ? 'border-amber-400/30 bg-amber-500/15 text-amber-100' : t.tone === 'ok' ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100' : 'border-cyan-400/25 bg-cyan-500/10 text-cyan-100'}`}>
              <Icon name={t.tone === 'error' ? 'alert' : t.tone === 'ok' ? 'check' : 'sparkles'} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">{t.message}</span>
            </div>
          ))}
        </div>
      </div>
    </SonicProvider>
  );
}
