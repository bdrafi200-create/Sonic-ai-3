import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, MessageSquarePlus, Sparkles } from 'lucide-react';
import { useChatStore } from '../../store/useChatStore';
import { useSettings } from '../../store/useSettings';
import { useVault } from '../../store/useVault';
import { Badge, Button, IconButton } from '../ui/kit';
import { MessageBubble } from './MessageBubble';
import { Composer } from './Composer';

const SUGGESTIONS = [
  { label: 'Summarize my notes', prompt: 'Summarize my saved notes and pull out the action items.' },
  { label: 'বাংলায় ব্যাখ্যা', prompt: 'বাংলায় সহজ ভাষায় ব্যাখ্যা করো: কীভাবে একটি AI এজেন্ট কাজ করে?' },
  { label: 'Draft a plan', prompt: 'Create a realistic 7-day plan to learn TypeScript from scratch.' },
  { label: 'Debug this', prompt: 'Help me debug a React component that re-renders infinitely. What should I check first?' },
];

export function ChatPanel({
  className = '',
  compact = false,
  autoListen = false,
  showHeader = true,
}: {
  className?: string;
  compact?: boolean;
  autoListen?: boolean;
  showHeader?: boolean;
}) {
  const conversations = useChatStore((state) => state.conversations);
  const activeId = useChatStore((state) => state.activeId);
  const status = useChatStore((state) => state.status);
  const streamingId = useChatStore((state) => state.streamingId);
  const send = useChatStore((state) => state.send);
  const stop = useChatStore((state) => state.stop);
  const newConversation = useChatStore((state) => state.newConversation);
  const hasKey = useVault((state) => state.hasKey);
  const demoMode = useSettings((state) => state.demoMode);
  const voiceState = useSettings((state) => state.voice.lang);

  const conversation = conversations.find((item) => item.id === activeId);
  const messages = conversation?.messages ?? [];
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' });
  }, [messages.length, streamingId, messages[messages.length - 1]?.content]);

  return (
    <div className={`flex min-h-0 flex-col overflow-hidden rounded-2xl glass ${className}`}>
      {showHeader ? (
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg border border-aqua/25 bg-aqua/10 text-aqua">
              <Sparkles size={13} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-xs font-semibold uppercase tracking-[0.16em] text-ink">
                {conversation?.title ?? 'Conversation'}
              </p>
              <p className="text-[10px] text-mute">
                {status === 'thinking' ? 'Thinking…' : `${messages.length} messages · ${voiceState === 'bn-BD' ? 'বাংলা' : 'English'} voice`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {demoMode ? <Badge tone="plasma">demo</Badge> : null}
            <IconButton label="New conversation" className="h-8 w-8" onClick={() => newConversation()}>
              <MessageSquarePlus size={15} />
            </IconButton>
          </div>
        </div>
      ) : null}

      {!hasKey && !demoMode ? (
        <div className="flex items-center justify-between gap-2 border-b border-coral/20 bg-coral/[0.06] px-3.5 py-2">
          <p className="flex items-center gap-1.5 text-[11px] text-coral">
            <KeyRound size={12} /> Add your own Gemini key to unlock real AI.
          </p>
          <Link to="/settings" className="text-[11px] font-semibold text-aqua underline decoration-aqua/40">
            Open settings
          </Link>
        </div>
      ) : null}

      <div ref={scrollRef} className={`min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3.5 sm:px-4 ${compact ? '' : 'lg:px-5'}`}>
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 text-center">
            <div className="relative grid h-14 w-14 place-items-center rounded-full border border-aqua/25 bg-aqua/[0.07]">
              <Sparkles size={22} className="text-aqua" />
              <span className="absolute inset-0 animate-pulse-soft rounded-full border border-plasma/20" />
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-ink">How can I help?</p>
              <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-mute">
                Ask in English or বাংলা. Voice, memory, files and the agent are wired to real local capabilities.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {SUGGESTIONS.map((suggestion) => (
                <Button
                  key={suggestion.label}
                  size="sm"
                  variant="soft"
                  className="rounded-full"
                  onClick={() => void send(suggestion.prompt)}
                  disabled={status === 'thinking'}
                >
                  {suggestion.label}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble key={message.id} message={message} streaming={streamingId === message.id} />
          ))
        )}
      </div>

      <Composer
        busy={status === 'thinking'}
        autoListen={autoListen}
        onSend={(text, attachments) => void send(text, attachments)}
        onStop={stop}
      />
    </div>
  );
}
