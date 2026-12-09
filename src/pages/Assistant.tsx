import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Mic, MicOff, Sparkles, Square, Volume2, VolumeX } from 'lucide-react';
import { ChatPanel } from '../components/chat/ChatPanel';
import { HolographicAvatar, type AvatarMode } from '../components/avatar/HolographicAvatar';
import { useSettings } from '../store/useSettings';
import { useRuntime } from '../store/useRuntime';
import { useChatStore } from '../store/useChatStore';
import { useMicLevel } from '../hooks/useSpeechInput';
import { cancelSpeech, speechSupport } from '../lib/voice/speech';
import { Badge, Button, Panel, Select, Slider, Toggle } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

export default function AssistantPage() {
  const [params] = useSearchParams();
  const autoListen = params.get('listen') === '1';
  const [started, setStarted] = useState(false);
  const settings = useSettings();
  const voiceState = useRuntime((state) => state.voiceState);
  const setVoiceState = useRuntime((state) => state.setVoiceState);
  const send = useChatStore((state) => state.send);
  const conversations = useChatStore((state) => state.conversations);
  const activeId = useChatStore((state) => state.activeId);
  const select = useChatStore((state) => state.select);
  const level = useMicLevel(voiceState === 'listening');

  useEffect(() => {
    if (autoListen && !started) setStarted(true);
  }, [autoListen, started]);

  const mode: AvatarMode = voiceState;

  return (
    <div>
      <PageHeader
        title="Assistant"
        description="Real conversation with your own key. Voice input runs while this tab is open; output can speak replies automatically."
        icon={<Sparkles size={18} />}
        actions={
          <>
            <Badge tone={speechSupport.recognition ? 'mint' : 'coral'}>
              {speechSupport.recognition ? 'voice ready' : 'voice unsupported'}
            </Badge>
            <Badge tone="aqua">{settings.model.replace('gemini-', 'gemini ')}</Badge>
          </>
        }
      />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="h-[calc(100dvh-220px)] min-h-[460px]">
          <ChatPanel className="h-full" autoListen={autoListen} />
        </div>

        <div className="space-y-3">
          <Panel className="relative overflow-hidden p-0">
            <div className="relative h-[210px]">
              <HolographicAvatar
                mode={mode}
                quality={settings.avatar.quality}
                reduceMotion={settings.avatar.reduceMotion}
                level={level}
                className="absolute inset-0"
              />
              <div className="absolute left-3 top-3">
                <Badge tone={mode === 'idle' ? 'aqua' : mode === 'thinking' ? 'plasma' : 'mint'}>{mode}</Badge>
              </div>
              <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
                <Button
                  size="sm"
                  variant={voiceState === 'speaking' ? 'danger' : 'soft'}
                  onClick={() => {
                    cancelSpeech();
                    setVoiceState('idle');
                  }}
                  disabled={voiceState !== 'speaking'}
                >
                  <Square size={11} /> Stop voice
                </Button>
              </div>
            </div>
          </Panel>

          <Panel className="p-4">
            <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Voice</h2>
            <div className="space-y-2.5">
              <label className="block text-[11px] text-mute">
                Recognition language
                <Select
                  className="mt-1"
                  value={settings.voice.lang}
                  onChange={(event) => settings.updateVoice({ lang: event.target.value as 'en-US' | 'bn-BD' })}
                >
                  <option value="en-US">English (en-US)</option>
                  <option value="bn-BD">বাংলা (bn-BD)</option>
                </Select>
              </label>
              <Slider label="Speech rate" min={0.6} max={1.6} step={0.05} value={settings.voice.rate} onChange={(rate) => settings.updateVoice({ rate })} format={(value) => `${value.toFixed(2)}×`} />
              <Toggle
                label="Speak replies aloud"
                hint="Uses the browser's system voices. Stop any time from the button above."
                checked={settings.voice.autoSpeak}
                onChange={(autoSpeak) => settings.updateVoice({ autoSpeak })}
              />
              <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-2.5 py-2 text-[11px] text-mute">
                {speechSupport.recognition ? <Mic size={13} className="text-mint" /> : <MicOff size={13} className="text-coral" />}
                <span>
                  {speechSupport.recognition
                    ? 'Recognition uses the browser vendor’s service; nothing is stored by this app.'
                    : 'This browser has no speech recognition. Chrome, Edge or Android Chrome support it.'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-mute">
                {speechSupport.synthesis ? <Volume2 size={13} className="text-aqua" /> : <VolumeX size={13} className="text-coral" />}
                <span>{speechSupport.synthesis ? 'Speech synthesis available.' : 'Speech synthesis unavailable.'}</span>
              </div>
            </div>
          </Panel>

          <Panel className="p-4">
            <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Conversations</h2>
            {conversations.length === 0 ? (
              <p className="text-[11px] text-mute">No conversations yet — send a message to start one.</p>
            ) : (
              <div className="max-h-44 space-y-1 overflow-y-auto">
                {conversations.slice(0, 8).map((conversation) => (
                  <button
                    key={conversation.id}
                    type="button"
                    onClick={() => select(conversation.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] transition-colors ${
                      conversation.id === activeId ? 'bg-aqua/10 text-aqua' : 'text-mute hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="truncate">{conversation.title}</span>
                    <span className="shrink-0 text-[10px] text-mute/60">{conversation.messages.length}</span>
                  </button>
                ))}
              </div>
            )}
          </Panel>

          <Panel className="p-4">
            <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Try</h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                'What can you actually do in this browser?',
                'আমার আজকের কাজের একটি প্ল্যান বানাও',
                'Explain my saved memories',
                'Open a web search for Gemini free tier limits',
              ].map((prompt) => (
                <Button key={prompt} size="sm" variant="soft" className="rounded-full" onClick={() => void send(prompt)}>
                  {prompt.length > 34 ? `${prompt.slice(0, 34)}…` : prompt}
                </Button>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
