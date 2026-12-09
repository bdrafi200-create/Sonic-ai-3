import { useEffect, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { useSonic } from '../lib/sonicApi';
import { formatTime } from '../lib/util';
import type { Attachment } from '../lib/types';
import { Badge, Button, Icon, Panel } from './ui';

const SUGGESTIONS = [
  'What can you do?',
  'Remember that I work on a PC and an Android phone',
  'Create a task: check the weather in Dhaka and save it to memory',
  'Remind me to stretch at 18:30',
];

export default function VoicePanel({ tab, onTab, draft }: { tab: 'voice' | 'chat'; onTab: (tab: 'voice' | 'chat') => void; draft?: { text: string; token: number } }) {
  const { state, patchSettings } = useApp();
  const { ask, busy, cancelRequest, voice } = useSonic();
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (draft && draft.text) {
      setText(draft.text);
      textRef.current?.focus();
    }
  }, [draft?.token]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state.messages.length, busy]);

  const send = async (value?: string) => {
    const body = (value ?? text).trim();
    if (!body && attachments.length === 0) return;
    setText('');
    const files = attachments;
    setAttachments([]);
    await ask(body || 'Please look at the attached image.', files);
  };

  const attach = async (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('read failed'));
      reader.readAsDataURL(file);
    });
    setAttachments((prev) => [...prev, {
      name: file.name,
      mimeType: file.type,
      size: file.size,
      dataUrl,
      data: dataUrl.split(',')[1] ?? '',
    }].slice(0, 4));
  };

  const lastAssistant = [...state.messages].reverse().find((m) => m.role === 'assistant' && !m.error);

  return (
    <Panel
      className="h-full"
      bodyClassName="flex min-h-0 flex-col"
      title={tab === 'voice' ? 'Voice' : 'Chat'}
      icon={tab === 'voice' ? 'mic' : 'send'}
      action={(
        <div className="flex items-center gap-1">
          <div className="flex rounded-lg border border-white/10 p-0.5">
            {(['voice', 'chat'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => onTab(t)}
                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition ${tab === t ? 'bg-cyan-400/20 text-cyan-200' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <Button size="sm" variant="ghost" aria-label="Voice output" onClick={() => patchSettings({ muted: !state.settings.muted })}>
            <Icon name={state.settings.muted ? 'volumeOff' : 'volume'} className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    >
      {tab === 'voice' && (
        <div className="border-b border-white/[0.06] px-3 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => (voice.listening ? voice.stop() : voice.start())}
              disabled={!voice.support.recognition}
              aria-pressed={voice.listening}
              className={`relative grid h-14 w-14 shrink-0 place-items-center rounded-full border transition disabled:opacity-40 ${voice.listening ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300' : 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300 hover:bg-cyan-400/20'}`}
            >
              {voice.listening && <span className="absolute inset-0 animate-ping rounded-full border border-emerald-400/40" />}
              <Icon name={voice.listening ? 'stop' : 'mic'} className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={voice.listening ? 'ok' : 'muted'} dot>{voice.listening ? 'Listening' : 'Idle'}</Badge>
                <Badge tone={voice.support.synthesis ? 'info' : 'warn'}>{voice.support.synthesis ? 'TTS ready' : 'No TTS'}</Badge>
                {!voice.support.recognition && <Badge tone="warn">Voice input unsupported</Badge>}
              </div>
              <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-400">
                {voice.interim || (voice.listening ? 'Speak now — English or বাংলা.' : lastAssistant ? `Last reply: ${lastAssistant.text.slice(0, 90)}` : 'Tap the microphone, or type below.')}
              </p>
            </div>
          </div>
          {lastAssistant && voice.support.synthesis && (
            <div className="mt-2 flex gap-1.5">
              <Button size="sm" variant="subtle" onClick={() => (voice.speaking ? voice.stopSpeaking() : voice.speak(lastAssistant.text))}>
                <Icon name={voice.speaking ? 'stop' : 'play'} className="h-3 w-3" />
                {voice.speaking ? 'Stop' : 'Replay reply'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setText(lastAssistant.text.slice(0, 400))}>Copy to composer</Button>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => patchSettings({ continuousMode: !state.settings.continuousMode })}
              aria-pressed={state.settings.continuousMode}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider transition ${state.settings.continuousMode ? 'border-emerald-400/50 bg-emerald-400/15 text-emerald-200' : 'border-white/10 text-slate-400 hover:text-slate-200'}`}
            >
              <Icon name="refresh" className="h-3 w-3" />
              Continuous {state.settings.continuousMode ? 'on' : 'off'}
            </button>
            {(voice.listening || voice.speaking) && (
              <Button size="sm" variant="ghost" onClick={() => { voice.stop(); voice.stopSpeaking(); }}>
                <Icon name="stop" className="h-3 w-3" /> Stop
              </Button>
            )}
          </div>
          {voice.listening && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-emerald-300">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Microphone is active
            </p>
          )}
        </div>
      )}

      <div ref={listRef} className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {state.messages.length === 0 && (
          <div className="space-y-3 py-4 text-center">
            <div className="mx-auto grid h-10 w-10 place-items-center rounded-2xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
              <Icon name="sparkles" className="h-4 w-4" />
            </div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">System ready</p>
            <p className="mx-auto max-w-[240px] text-xs leading-relaxed text-slate-400">
              {state.keys.length ? 'Ask anything, or try one of these.' : 'Add your own Gemini API key in API Keys to enable real AI replies. Everything else already works locally.'}
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-slate-300 transition hover:border-cyan-400/40 hover:text-cyan-200">
                  {s.length > 38 ? `${s.slice(0, 36)}…` : s}
                </button>
              ))}
            </div>
          </div>
        )}

        {state.messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[92%] rounded-2xl px-3 py-2 text-[12.5px] leading-relaxed ${m.role === 'user' ? 'border border-cyan-400/25 bg-cyan-400/10 text-cyan-50' : m.error ? 'border border-rose-400/25 bg-rose-500/10 text-rose-200' : 'border border-white/[0.07] bg-white/[0.03] text-slate-200'}`}>
              {m.attachments?.length ? (
                <div className="mb-1.5 flex flex-wrap gap-1.5">
                  {m.attachments.map((a) => (a.dataUrl ? <img key={a.name} src={a.dataUrl} alt={a.name} className="h-14 w-14 rounded-lg object-cover" /> : null))}
                </div>
              ) : null}
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              <div className="mt-1 flex items-center gap-1.5 text-[9.5px] uppercase tracking-wider text-slate-500">
                <span>{formatTime(m.at)}</span>
                {m.model && <span className="truncate">· {m.model}</span>}
                {m.error && <span className="text-rose-400">· error</span>}
              </div>
            </div>
          </div>
        ))}

        {busy && (
          <div className="flex items-center gap-2 px-1 text-[11px] text-cyan-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan-400" />
            Working…
            <button type="button" onClick={cancelRequest} className="ml-auto rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-slate-300 hover:text-white">Cancel</button>
          </div>
        )}
      </div>

      <div className="border-t border-white/[0.06] p-2.5">
        {attachments.length > 0 && (
          <div className="mb-2 flex gap-1.5">
            {attachments.map((a) => (
              <span key={a.name} className="group relative">
                {a.dataUrl && <img src={a.dataUrl} alt={a.name} className="h-11 w-11 rounded-lg border border-white/10 object-cover" />}
                <button
                  type="button"
                  aria-label={`Remove ${a.name}`}
                  onClick={() => setAttachments((prev) => prev.filter((x) => x.name !== a.name))}
                  className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-rose-500 text-white"
                >
                  <Icon name="close" className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="flex items-end gap-1.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void attach(f); e.target.value = ''; }}
          />
          <Button size="sm" variant="ghost" aria-label="Attach image" onClick={() => fileRef.current?.click()}>
            <Icon name="image" />
          </Button>
          <textarea
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); }
            }}
            rows={1}
            placeholder="Type to Sonic, or use SONIC commands…"
            aria-label="Message"
            className="input max-h-28 min-h-[38px] flex-1 resize-none py-2 text-[12.5px]"
          />
          <Button variant="primary" size="md" aria-label="Send message" onClick={() => void send()} disabled={busy || (!text.trim() && !attachments.length)}>
            <Icon name="send" className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1 px-1 text-[9.5px] text-slate-600">Enter sends · Shift+Enter adds a line · commands start with SONIC</p>
      </div>
    </Panel>
  );
}
