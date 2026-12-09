import { create } from 'zustand';
import type { AttachmentPayload, ChatMessage, Conversation } from '../types';
import { deleteRecord, newId, putRecord, stores } from '../lib/db';
import { titleFromText } from '../lib/ai/brain';
import { runChat } from '../lib/ai/brain';
import { AIError, toUserMessage, type ChatTurn } from '../lib/ai/provider';
import { retrieveRelevant, saveMemory } from '../lib/memory/memoryStore';
import { skillsSummary } from '../lib/skills/registry';
import { parseCommand } from '../lib/commands/spec';
import { runCommand } from '../lib/commands/execute';
import { useSettings } from './useSettings';
import { useRuntime } from './useRuntime';
import { speak, cancelSpeech } from '../lib/voice/speech';

let controller: AbortController | null = null;

interface ChatState {
  conversations: Conversation[];
  activeId: string | null;
  ready: boolean;
  status: 'idle' | 'thinking';
  streamingId: string | null;
  error: string | null;
  load: () => Promise<void>;
  newConversation: () => string;
  select: (id: string) => void;
  remove: (id: string) => Promise<void>;
  rename: (id: string, title: string) => Promise<void>;
  send: (text: string, attachments?: AttachmentPayload[]) => Promise<void>;
  stop: () => void;
  clearAll: () => Promise<void>;
  remember: (text: string, kind?: 'fact' | 'preference' | 'project') => Promise<void>;
}

function persist(conversation: Conversation) {
  void putRecord(stores.conversations, conversation).catch(() => undefined);
}

export const useChatStore = create<ChatState>()((set, get) => ({
  conversations: [],
  activeId: null,
  ready: false,
  status: 'idle',
  streamingId: null,
  error: null,

  load: async () => {
    try {
      const { listRecords } = await import('../lib/db');
      const conversations = (await listRecords<Conversation>(stores.conversations)).sort(
        (a, b) => b.updatedAt - a.updatedAt,
      );
      set({
        conversations,
        activeId: get().activeId ?? conversations[0]?.id ?? null,
        ready: true,
      });
    } catch {
      set({ ready: true });
    }
  },

  newConversation: () => {
    const conversation: Conversation = {
      id: newId('conv'),
      title: 'New conversation',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    set((state) => ({ conversations: [conversation, ...state.conversations], activeId: conversation.id, error: null }));
    persist(conversation);
    return conversation.id;
  },

  select: (id) => set({ activeId: id, error: null }),

  remove: async (id) => {
    await deleteRecord(stores.conversations, id);
    set((state) => {
      const conversations = state.conversations.filter((conversation) => conversation.id !== id);
      return {
        conversations,
        activeId: state.activeId === id ? (conversations[0]?.id ?? null) : state.activeId,
      };
    });
  },

  rename: async (id, title) => {
    const conversation = get().conversations.find((item) => item.id === id);
    if (!conversation) return;
    const next = { ...conversation, title: title.trim() || conversation.title, updatedAt: Date.now() };
    set((state) => ({
      conversations: state.conversations.map((item) => (item.id === id ? next : item)),
    }));
    persist(next);
  },

  stop: () => {
    controller?.abort();
    controller = null;
    cancelSpeech();
    useRuntime.getState().setVoiceState('idle');
    set({ status: 'idle', streamingId: null });
  },

  remember: async (text, kind = 'fact') => {
    await saveMemory({ text, kind, source: 'chat' });
    useRuntime.getState().notify('Saved to memory', text.slice(0, 120), 'success');
    useRuntime.getState().log('memory', `Saved a memory from chat: ${text.slice(0, 80)}`);
  },

  send: async (text, attachments = []) => {
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    // Unified command system: recognised commands run a real handler instead of
    // being sent to the model. `SONIC STOP` must work while a reply is streaming.
    const command = attachments.length === 0 ? parseCommand(trimmed) : null;
    if (command) {
      const runtime = useRuntime.getState();
      let conversation = get().conversations.find((item) => item.id === get().activeId);
      if (!conversation) {
        const createdId = get().newConversation();
        conversation = get().conversations.find((item) => item.id === createdId)!;
      }
      const replyId = newId('msg');
      const withCommand: Conversation = {
        ...conversation,
        title: conversation.messages.length === 0 ? titleFromText(trimmed) : conversation.title,
        messages: [
          ...conversation.messages,
          { id: newId('msg'), role: 'user', content: trimmed, createdAt: Date.now() },
          { id: replyId, role: 'assistant', content: '', createdAt: Date.now(), model: 'command' },
        ],
        updatedAt: Date.now(),
      };
      set((state) => ({
        conversations: state.conversations.map((item) => (item.id === withCommand.id ? withCommand : item)),
        error: null,
      }));
      persist(withCommand);
      runtime.log('system', `Command run: ${command.id}`);
      const reply = await runCommand(command);
      set((state) => ({
        conversations: state.conversations.map((item) =>
          item.id === withCommand.id
            ? {
                ...item,
                messages: item.messages.map((message) => (message.id === replyId ? { ...message, content: reply } : message)),
                updatedAt: Date.now(),
              }
            : item,
        ),
      }));
      const finalConversation = get().conversations.find((item) => item.id === withCommand.id);
      if (finalConversation) persist(finalConversation);
      return;
    }

    if (get().status === 'thinking') return;

    const settings = useSettings.getState();
    const runtime = useRuntime.getState();

    let conversation = get().conversations.find((item) => item.id === get().activeId);
    if (!conversation) {
      const id = get().newConversation();
      conversation = get().conversations.find((item) => item.id === id)!;
    }

    const userMessage: ChatMessage = {
      id: newId('msg'),
      role: 'user',
      content: trimmed || 'Analyze the attached file.',
      createdAt: Date.now(),
      attachments: attachments.map((attachment) => attachment.ref),
    };
    const assistantId = newId('msg');
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model: settings.demoMode ? 'demo' : settings.model,
      demo: settings.demoMode,
    };

    const history: ChatTurn[] = conversation.messages.map((message) => ({
      role: message.role === 'assistant' ? 'assistant' : 'user',
      text: message.content,
    }));

    const nextConversation: Conversation = {
      ...conversation,
      title: conversation.messages.length === 0 ? titleFromText(trimmed || attachments[0]?.ref.name || 'New conversation') : conversation.title,
      messages: [...conversation.messages, userMessage, assistantMessage],
      updatedAt: Date.now(),
    };

    set((state) => ({
      conversations: state.conversations.map((item) => (item.id === nextConversation.id ? nextConversation : item)),
      status: 'thinking',
      streamingId: assistantId,
      error: null,
    }));
    persist(nextConversation);
    runtime.setVoiceState('thinking');
    runtime.log('ai', `Prompt sent (${settings.demoMode ? 'demo mode' : settings.model})`);

    controller = new AbortController();
    let streamed = '';

    const patchAssistant = (patch: Partial<ChatMessage>) => {
      set((state) => ({
        conversations: state.conversations.map((item) =>
          item.id === nextConversation.id
            ? {
                ...item,
                messages: item.messages.map((message) =>
                  message.id === assistantId ? { ...message, ...patch } : message,
                ),
              }
            : item,
        ),
      }));
    };

    try {
      const memories = settings.memoryEnabled ? await import('../lib/memory/memoryStore').then((mod) => mod.listMemories()) : [];
      const relevant = retrieveRelevant(memories, trimmed, 6);

      const result = await runChat({
        history,
        text: trimmed,
        attachments,
        settings,
        memories: relevant,
        skillsSummary: skillsSummary(),
        signal: controller.signal,
        onDelta: (delta) => {
          streamed += delta;
          patchAssistant({ content: streamed });
        },
      });

      patchAssistant({ content: result.text, demo: result.demo, model: result.model, error: false });
      const finalConversation = get().conversations.find((item) => item.id === nextConversation.id);
      if (finalConversation) persist({ ...finalConversation, updatedAt: Date.now() });

      runtime.log('ai', `Reply received (${result.text.length} chars${result.demo ? ', demo' : ''})`);

      if (settings.voice.autoSpeak && result.text) {
        runtime.setVoiceState('speaking');
        speak(result.text, {
          lang: settings.voice.lang,
          rate: settings.voice.rate,
          pitch: settings.voice.pitch,
          voiceURI: settings.voice.voiceURI,
          onEnd: () => runtime.setVoiceState('idle'),
          onError: () => runtime.setVoiceState('idle'),
        });
      } else {
        runtime.setVoiceState('idle');
      }
    } catch (error) {
      const message =
        error instanceof AIError && error.code === 'cancelled'
          ? 'Generation stopped.'
          : toUserMessage(error);
      patchAssistant({ content: streamed ? `${streamed}\n\n— stopped: ${message}` : message, error: true });
      set({ error: message });
      runtime.setVoiceState('idle');
      runtime.log('ai', message, 'error');
      const finalConversation = get().conversations.find((item) => item.id === nextConversation.id);
      if (finalConversation) persist({ ...finalConversation, updatedAt: Date.now() });
    } finally {
      controller = null;
      set({ status: 'idle', streamingId: null });
    }
  },

  clearAll: async () => {
    const { clearStore } = await import('../lib/db');
    await clearStore(stores.conversations);
    set({ conversations: [], activeId: null, error: null });
  },
}));
