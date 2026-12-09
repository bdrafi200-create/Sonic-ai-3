import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Mic, MicOff, Paperclip, Square, X } from 'lucide-react';
import type { AttachmentPayload } from '../../types';
import { useSettings } from '../../store/useSettings';
import { useRuntime } from '../../store/useRuntime';
import { fileToPayload } from '../../lib/ai/vision';
import { formatBytes } from '../../lib/format';
import { useSpeechInput } from '../../hooks/useSpeechInput';
import { IconButton } from '../ui/kit';

interface Props {
  busy: boolean;
  autoListen?: boolean;
  onSend: (text: string, attachments: AttachmentPayload[]) => void;
  onStop: () => void;
}

const MAX_FILES = 4;
const MAX_BYTES = 14 * 1024 * 1024;

export function Composer({ busy, autoListen, onSend, onStop }: Props) {
  const [draft, setDraft] = useState('');
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [reading, setReading] = useState(false);
  const settings = useSettings();
  const listenRequest = useRuntime((state) => state.listenRequest);
  const notify = useRuntime((state) => state.notify);
  const setVoiceState = useRuntime((state) => state.setVoiceState);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const { listening, interim, start, stop, supported } = useSpeechInput({
    lang: settings.voice.lang,
    continuous: true,
    onFinal: (text) => {
      setDraft('');
      onSend(text, []);
    },
    onError: (message) => {
      notify('Voice input', message, 'error');
      setVoiceState('idle');
    },
  });

  useEffect(() => {
    setVoiceState(listening ? 'listening' : 'idle');
    return () => setVoiceState('idle');
  }, [listening, setVoiceState]);

  useEffect(() => {
    if (autoListen && supported) start();
    // Only react to the initial auto-listen request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // "SONIC LISTEN" asks the composer to open the microphone.
  useEffect(() => {
    if (listenRequest > 0 && supported) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listenRequest]);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 168)}px`;
  }, [draft]);

  const toggleMic = () => {
    if (!supported) {
      notify('Speech recognition unavailable', 'This browser has no speech recognition. Chrome, Edge or Android Chrome work.', 'warn');
      return;
    }
    if (listening) stop();
    else start();
  };

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const next: AttachmentPayload[] = [];
    setReading(true);
    for (const file of Array.from(files)) {
      if (attachments.length + next.length >= MAX_FILES) {
        notify('Attachment limit', `Up to ${MAX_FILES} files per message.`, 'warn');
        break;
      }
      if (file.size > MAX_BYTES) {
        notify('File too large', `${file.name} is ${formatBytes(file.size)}. Limit is ${formatBytes(MAX_BYTES)}.`, 'warn');
        continue;
      }
      try {
        next.push(await fileToPayload(file));
      } catch {
        notify('Could not read file', file.name, 'error');
      }
    }
    setAttachments((current) => [...current, ...next]);
    setReading(false);
    if (fileRef.current) fileRef.current.value = '';
  };

  const submit = () => {
    if (busy || reading) return;
    const text = draft.trim();
    if (!text && attachments.length === 0) return;
    onSend(text, attachments);
    setDraft('');
    setAttachments([]);
    if (listening) stop();
  };

  return (
    <div className="border-t border-white/[0.06] bg-[#070f18]/60 p-2.5 sm:p-3">
      {listening ? (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-mint/25 bg-mint/[0.06] px-2.5 py-1.5 text-[11px] text-mint">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" />
          <span className="truncate">{interim || 'Listening — speak now (tap the mic to stop)'}</span>
        </div>
      ) : null}

      {attachments.length ? (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {attachments.map((attachment) => (
            <span
              key={attachment.ref.id}
              className="inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-mute"
            >
              <Paperclip size={11} className="shrink-0" />
              <span className="truncate">{attachment.ref.name}</span>
              <span className="shrink-0 text-mute/60">{formatBytes(attachment.ref.size)}</span>
              <button
                type="button"
                aria-label={`Remove ${attachment.ref.name}`}
                onClick={() => setAttachments((current) => current.filter((item) => item.ref.id !== attachment.ref.id))}
                className="rounded p-0.5 hover:text-coral"
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex items-end gap-1.5 rounded-2xl border border-white/10 bg-[#0a141f]/90 p-1.5 focus-within:border-aqua/35">
        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf,.txt,.md,.csv,.json,.log,.yaml,.yml"
          multiple
          className="hidden"
          onChange={(event) => void addFiles(event.target.files)}
        />
        <IconButton
          label="Attach image or document"
          className="h-9 w-9 border-0 bg-transparent"
          onClick={() => fileRef.current?.click()}
          disabled={busy || reading}
        >
          <Paperclip size={16} />
        </IconButton>

        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          rows={1}
          placeholder={listening ? 'Listening…' : 'Ask SONIC anything — বাংলা বা English'}
          aria-label="Message"
          className="max-h-[168px] min-h-[36px] flex-1 resize-none bg-transparent px-1 py-2 text-[13px] leading-relaxed text-ink placeholder:text-mute/55 focus:outline-none"
        />

        <IconButton
          label={listening ? 'Stop listening' : 'Start voice input'}
          onClick={toggleMic}
          disabled={busy}
          className={`h-9 w-9 border-0 bg-transparent ${listening ? 'text-mint' : ''}`}
        >
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
        </IconButton>

        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-coral/20 text-coral transition-colors hover:bg-coral/30"
          >
            <Square size={14} />
          </button>
        ) : (
          <button
            type="button"
            onClick={submit}
            disabled={reading || (!draft.trim() && attachments.length === 0)}
            aria-label="Send message"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-aqua text-[#03141a] transition-opacity disabled:opacity-35"
          >
            <ArrowUp size={17} strokeWidth={2.6} />
          </button>
        )}
      </div>
      <p className="mt-1.5 px-1 text-[10px] leading-relaxed text-mute/60">
        Enter sends · Shift+Enter adds a line · voice runs only while this tab is open
      </p>
    </div>
  );
}
