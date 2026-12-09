import { describe, expect, it } from 'vitest';
import { executeCommand, handleInput, type CommandContext } from './executor';
import { parseCommand } from './parser';
import type { AppState } from '../store';
import type { ChatMessage } from '../types';

function makeCtx(): CommandContext {
  let state: AppState = {
    messages: [], memories: [], tasks: [], keys: [],
    settings: {
      theme: 'dark', language: 'auto', personality: 'friendly', answerLength: 'balanced',
      rate: 1, muted: true, perfMode: 'balanced', autoMemory: false, confirmSensitive: true,
      expressiveness: 'balanced', continuousMode: false,
    },
    reminders: [], activity: [], avatar: 'idle', mood: 'calm', selectedCountry: 'BD', disabledSkills: [],
  };
  const messages: ChatMessage[] = [];

  const ctx: CommandContext = {
    get state() { return state; },
    set: (updater) => { state = updater(state); },
    pushMessage: (message) => {
      const full = { id: `m${messages.length}`, at: Date.now(), ...message } as ChatMessage;
      messages.push(full);
      return full;
    },
    log: () => {},
    setAvatar: () => {},
    patchSettings: (patch) => { state = { ...state, settings: { ...state.settings, ...patch } }; },
    openPanel: () => {},
    speak: () => {},
    stopSpeaking: () => {},
    startListening: () => {},
    stopListening: () => {},
    sendToAI: async () => {},
    createTask: async () => {},
    runTask: async () => {},
    addReminder: (text, at, repeat) => {
      state = { ...state, reminders: [...state.reminders, { id: 'r1', text, at, repeat, enabled: true }] };
    },
    confirm: async () => true,
    clearConversation: () => { state = { ...state, messages: [] }; },
    exportData: () => {},
    saveMemory: (title, content, category) => {
      const entry = {
        id: `mem_${state.memories.length + 1}`,
        category: category ?? 'note',
        title,
        content,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      state = { ...state, memories: [entry, ...state.memories] };
      return entry.id;
    },
    runSkill: async () => ({ ok: true, output: 'ok', verified: true }),
    testKey: async () => 'works',
    share: async () => true,
    captureScreen: async () => 'captured',
    createWebsite: async () => {},
  };

  return ctx;
}

describe('command executor', () => {
  it('reports status with real counters', async () => {
    const ctx = makeCtx();
    const outcome = await executeCommand(parseCommand('SONIC STATUS')!, ctx);
    expect(outcome.ok).toBe(true);
    expect(outcome.message).toContain('Memories: 0');
  });

  it('saves a memory through the real handler', async () => {
    const ctx = makeCtx();
    const outcome = await executeCommand(parseCommand('SONIC REMEMBER I like tea')!, ctx);
    expect(outcome.ok).toBe(true);
    expect(ctx.state.memories).toHaveLength(1);
    expect(ctx.state.memories[0].content).toBe('I like tea');
  });

  it('validates a language argument', async () => {
    const ctx = makeCtx();
    const bad = await executeCommand(parseCommand('SONIC SET LANGUAGE klingon')!, ctx);
    expect(bad.ok).toBe(false);
    const good = await executeCommand(parseCommand('SONIC SET LANGUAGE bn')!, ctx);
    expect(good.ok).toBe(true);
    expect(ctx.state.settings.language).toBe('bn');
  });

  it('refuses an invalid web address instead of pretending', async () => {
    const ctx = makeCtx();
    const outcome = await executeCommand(parseCommand('SONIC OPEN WEBSITE not a url')!, ctx);
    expect(outcome.ok).toBe(false);
  });

  it('reports that app control needs the native build', async () => {
    const ctx = makeCtx();
    const outcome = await executeCommand(parseCommand('SONIC OPEN APP WhatsApp')!, ctx);
    expect(outcome.ok).toBe(false);
    expect(outcome.message).toMatch(/Android|desktop companion/i);
  });

  it('fails clearly for an unknown memory id', async () => {
    const ctx = makeCtx();
    const outcome = await executeCommand(parseCommand('SONIC DELETE MEMORY mem_missing')!, ctx);
    expect(outcome.ok).toBe(false);
  });

  it('handles a command and leaves chat text to the AI', async () => {
    const ctx = makeCtx();
    expect(await handleInput('SONIC HELP', ctx)).toBe(true);
    expect(await handleInput('tell me a joke', ctx)).toBe(false);
  });

  it('reports an unknown SONIC command rather than guessing', async () => {
    const ctx = makeCtx();
    const handled = await handleInput('SONIC FLY', ctx);
    expect(handled).toBe(true);
  });
});
