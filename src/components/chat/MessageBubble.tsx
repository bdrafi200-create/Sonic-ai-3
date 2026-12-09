import { useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AlertCircle, BookmarkPlus, Check, Copy, FileText, Sparkles } from 'lucide-react';
import type { ChatMessage } from '../../types';
import { useChatStore } from '../../store/useChatStore';
import { useRuntime } from '../../store/useRuntime';
import { Badge } from '../ui/kit';

export function MessageBubble({ message, streaming }: { message: ChatMessage; streaming: boolean }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const remember = useChatStore((state) => state.remember);
  const notify = useRuntime((state) => state.notify);
  const isUser = message.role === 'user';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      notify('Clipboard blocked', 'Your browser refused clipboard access.', 'warn');
    }
  };

  return (
    <div className={`group flex gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-[11px] font-bold ${
          isUser ? 'border-white/10 bg-white/5 text-mute' : 'border-aqua/25 bg-aqua/10 text-aqua'
        }`}
        aria-hidden="true"
      >
        {isUser ? 'You' : <Sparkles size={13} />}
      </div>

      <div className={`min-w-0 max-w-[88%] ${isUser ? 'items-end text-right' : ''}`}>
        <div
          className={`inline-block rounded-2xl px-3.5 py-2.5 text-left text-[13px] leading-relaxed ${
            isUser
              ? 'rounded-tr-sm border border-aqua/20 bg-aqua/[0.09] text-ink'
              : message.error
                ? 'rounded-tl-sm border border-coral/30 bg-coral/[0.07] text-ink'
                : 'rounded-tl-sm border border-white/[0.07] bg-white/[0.035] text-ink/95'
          }`}
        >
          {message.attachments?.length ? (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {message.attachments.map((attachment) => (
                <span
                  key={attachment.id}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-white/10 bg-black/20 px-1.5 py-0.5 text-[10px] text-mute"
                >
                  <FileText size={10} />
                  <span className="truncate">{attachment.name}</span>
                </span>
              ))}
            </div>
          ) : null}

          {isUser ? (
            <p className="whitespace-pre-wrap break-words">{message.content}</p>
          ) : (
            <div className="sonic-markdown min-w-0 break-words">
              <Markdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">{children}</ul>,
                  ol: ({ children }) => <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">{children}</ol>,
                  a: ({ children, href }) => (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-aqua underline decoration-aqua/40 underline-offset-2">
                      {children}
                    </a>
                  ),
                  code: ({ children, className }) => (
                    <code className={`rounded bg-black/40 px-1 py-0.5 font-mono text-[0.85em] ${className ?? ''}`}>{children}</code>
                  ),
                  pre: ({ children }) => (
                    <pre className="mb-2 overflow-x-auto rounded-xl border border-white/10 bg-[#050b12] p-2.5 font-mono text-[11px] leading-relaxed last:mb-0">
                      {children}
                    </pre>
                  ),
                  h1: ({ children }) => <h3 className="mb-1 mt-2 font-display text-sm font-semibold text-ink">{children}</h3>,
                  h2: ({ children }) => <h3 className="mb-1 mt-2 font-display text-sm font-semibold text-ink">{children}</h3>,
                  h3: ({ children }) => <h4 className="mb-1 mt-2 text-[13px] font-semibold text-ink">{children}</h4>,
                  blockquote: ({ children }) => <blockquote className="mb-2 border-l-2 border-aqua/30 pl-2.5 text-mute">{children}</blockquote>,
                  table: ({ children }) => <div className="mb-2 overflow-x-auto"><table className="w-full border-collapse text-[11px]">{children}</table></div>,
                  th: ({ children }) => <th className="border-b border-white/10 px-1.5 py-1 text-left font-semibold text-mute">{children}</th>,
                  td: ({ children }) => <td className="border-b border-white/5 px-1.5 py-1">{children}</td>,
                }}
              >
                {message.content || (streaming ? '' : ' ')}
              </Markdown>
              {streaming ? <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-blink bg-aqua align-middle" /> : null}
            </div>
          )}
        </div>

        <div className={`mt-1 flex items-center gap-1.5 text-[10px] text-mute/60 ${isUser ? 'justify-end' : ''}`}>
          <span>{new Date(message.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
          {message.demo ? <Badge tone="plasma">simulated</Badge> : message.model ? <span className="truncate">{message.model.replace('gemini-', 'gemini ')}</span> : null}
          {message.error ? <AlertCircle size={11} className="text-coral" /> : null}
          {message.content ? (
            <span className="flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
              <button type="button" onClick={copy} aria-label="Copy message" className="rounded p-0.5 hover:text-aqua">
                {copied ? <Check size={11} /> : <Copy size={11} />}
              </button>
              {!isUser ? (
                <button
                  type="button"
                  aria-label="Save to memory"
                  className="rounded p-0.5 hover:text-mint"
                  onClick={async () => {
                    await remember(message.content.slice(0, 2000));
                    setSaved(true);
                  }}
                >
                  {saved ? <Check size={11} /> : <BookmarkPlus size={11} />}
                </button>
              ) : null}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
