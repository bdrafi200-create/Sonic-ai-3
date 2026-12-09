import type { AppState } from '../store';
import type { AvatarState, ChatMessage, MemoryCategory, Mood, PanelId, Settings } from '../types';
import type { SkillResult } from '../skills/registry';
import { parseWhen } from '../reminders';
import { parseClock } from '../reminders';
import { searchMemories } from '../memory';
import { PERSONALITIES } from '../personality';
import { detectIntent, looksLikeCommand, parseCommand, type ParsedCommand } from './parser';
import { openExternal } from '../util';

export interface CommandContext {
  state: AppState;
  set: (updater: (prev: AppState) => AppState) => void;
  pushMessage: (message: Pick<ChatMessage, 'role' | 'text'> & Partial<ChatMessage>) => ChatMessage;
  log: (kind: string, text: string, ok?: boolean) => void;
  setAvatar: (state: AvatarState) => void;
  setMood?: (mood: Mood) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  openPanel: (panel: PanelId) => void;
  speak: (text: string) => void;
  stopSpeaking: () => void;
  startListening: () => void;
  stopListening: () => void;
  sendToAI: (text: string) => Promise<void>;
  createTask: (request: string) => Promise<void>;
  runTask: (id: string) => Promise<void>;
  addReminder: (text: string, at: number, repeat: 'none' | 'daily' | 'weekly') => void;
  confirm: (message: string) => Promise<boolean>;
  clearConversation: () => void;
  exportData: (format: string) => void;
  saveMemory: (title: string, content: string, category?: MemoryCategory) => string;
  runSkill: (id: string, args: Record<string, unknown>) => Promise<SkillResult>;
  testKey: () => Promise<string>;
  share: (text: string) => Promise<boolean>;
  captureScreen: () => Promise<string>;
  createWebsite: (description: string) => Promise<void>;
}

export interface CommandOutcome {
  ok: boolean;
  message: string;
}

const fail = (message: string): CommandOutcome => ({ ok: false, message });

function findTask(ctx: CommandContext, ref: string) {
  const tasks = ctx.state.tasks;
  return tasks.find((t) => t.id === ref)
    ?? tasks.find((t) => t.id.toLowerCase().startsWith(ref.toLowerCase()))
    ?? tasks.find((t) => t.title.toLowerCase().includes(ref.toLowerCase()));
}

export async function executeCommand(command: ParsedCommand, ctx: CommandContext): Promise<CommandOutcome> {
  const { args, id } = command;

  switch (id) {
    // A — General
    case 'general.help':
      ctx.openPanel('about');
      return { ok: true, message: 'Command reference opened. Every command is listed with its group, example and permission. Natural language works too — try "remind me to call mom at 18:30".' };
    case 'general.status': {
      const provider = ctx.state.keys.length ? 'configured' : 'unconfigured';
      return {
        ok: true,
        message: [
          `System: online · Network: ${navigator.onLine ? 'online' : 'offline'} · AI provider: ${provider}`,
          `Memories: ${ctx.state.memories.length} · Tasks: ${ctx.state.tasks.length} · Reminders: ${ctx.state.reminders.length}`,
          `Personality: ${ctx.state.settings.personality} · Language: ${ctx.state.settings.language} · Performance: ${ctx.state.settings.perfMode}`,
        ].join('\n'),
      };
    }
    case 'general.about':
      ctx.openPanel('about');
      return { ok: true, message: 'SONIC AI ULTIMATE — local-first personal assistant. Your API key, memories and conversations stay on this device.' };
    case 'general.pause':
      ctx.stopSpeaking();
      ctx.stopListening();
      ctx.setAvatar('idle');
      return { ok: true, message: 'Paused. Say "listen" when you want to continue.' };
    case 'general.rest':
      ctx.stopSpeaking();
      ctx.stopListening();
      ctx.setAvatar('resting');
      return { ok: true, message: 'Resting. Tap the microphone or send a message to wake me.' };
    case 'general.stop':
    case 'general.cancel':
      ctx.stopSpeaking();
      ctx.stopListening();
      ctx.setAvatar('idle');
      return { ok: true, message: 'Stopped the current voice activity.' };
    case 'general.restart': {
      const approved = await ctx.confirm('Restart the session? This clears the current conversation from the screen (memories and settings are kept).');
      if (!approved) return fail('Restart cancelled.');
      ctx.clearConversation();
      return { ok: true, message: 'Session restarted. Memories and settings are untouched.' };
    }

    // B — Voice
    case 'voice.listen':
      ctx.startListening();
      return { ok: true, message: 'Listening… speak now.' };
    case 'voice.stopListening':
      ctx.stopListening();
      return { ok: true, message: 'Microphone stopped.' };
    case 'voice.speak': {
      const last = [...ctx.state.messages].reverse().find((m) => m.role === 'assistant' && !m.error);
      if (!last) return fail('There is no assistant reply to speak yet.');
      ctx.speak(last.text);
      return { ok: true, message: 'Reading the last reply aloud.' };
    }
    case 'voice.mute':
      ctx.patchSettings({ muted: true });
      ctx.stopSpeaking();
      return { ok: true, message: 'Voice output muted.' };
    case 'voice.unmute':
      ctx.patchSettings({ muted: false });
      return { ok: true, message: 'Voice output unmuted.' };
    case 'voice.settings':
      ctx.openPanel('settings');
      return { ok: true, message: 'Voice settings opened.' };

    // C — Memory
    case 'memory.remember': {
      const content = args.content?.trim();
      if (!content) return fail('Tell me what to remember, for example: SONIC REMEMBER I prefer tea over coffee.');
      const memoryId = ctx.saveMemory(content.slice(0, 60), content);
      return { ok: true, message: `Saved to memory (${memoryId}). You can inspect or delete it in Memory.` };
    }
    case 'memory.search': {
      const hits = searchMemories(ctx.state.memories, args.query ?? '');
      ctx.openPanel('memory');
      if (!hits.length) return { ok: true, message: `No memory matched "${args.query}".` };
      return { ok: true, message: hits.slice(0, 6).map((m) => `• ${m.title}: ${m.content}`).join('\n') };
    }
    case 'memory.edit':
      ctx.openPanel('memory');
      return { ok: true, message: 'Memory opened — select the entry and edit it there.' };
    case 'memory.delete': {
      const entry = ctx.state.memories.find((m) => m.id === args.id);
      if (!entry) return fail(`No memory with id "${args.id}".`);
      const approved = await ctx.confirm(`Delete this memory?\n\n"${entry.content}"`);
      if (!approved) return fail('Delete cancelled.');
      ctx.set((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== entry.id) }));
      return { ok: true, message: 'Memory deleted.' };
    }
    case 'memory.show':
      ctx.openPanel('memory');
      return { ok: true, message: `${ctx.state.memories.length} memory item(s).` };
    case 'memory.clear': {
      const approved = await ctx.confirm(`Delete all ${ctx.state.memories.length} memories? This cannot be undone.`);
      if (!approved) return fail('Clear cancelled.');
      ctx.set((prev) => ({ ...prev, memories: [] }));
      return { ok: true, message: 'All memories cleared.' };
    }

    // D — Apps
    case 'apps.open':
    case 'apps.close':
    case 'apps.find':
    case 'apps.status':
      return fail(
        `Controlling other apps is not possible from the browser build. "${args.app}" can be launched by the native Android app (android/) or the desktop companion for allow-listed PC apps. Nothing was executed.`,
      );

    // E — Web
    case 'web.search': {
      const query = args.query ?? '';
      const url = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
      const opened = openExternal(url);
      return opened
        ? { ok: true, message: `Opened a web search for "${query}".` }
        : fail('The browser blocked the new tab — allow pop-ups for this page.');
    }
    case 'web.open': {
      const raw = args.url ?? '';
      const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const opened = openExternal(withScheme);
      return opened ? { ok: true, message: `Opened ${withScheme}.` } : fail('That is not a valid web address.');
    }
    case 'web.summarize':
      return fail('A web page cannot be read from another site because of browser same-origin rules. Paste the text into Documents, or use the desktop companion for page extraction.');
    case 'web.find': {
      const query = args.query ?? '';
      openExternal(`https://duckduckgo.com/?q=${encodeURIComponent(query)}`);
      return { ok: true, message: `Opened search results for "${query}". Ask me to summarise any text you paste back.` };
    }

    // F — Files
    case 'files.open':
    case 'files.search':
    case 'files.read':
    case 'files.summarize':
      ctx.openPanel('documents');
      return { ok: true, message: 'Documents opened. The browser can only read files you pick explicitly — choose a PDF, DOCX, TXT, CSV or JSON there.' };
    case 'files.export':
      ctx.exportData(args.format ?? 'json');
      return { ok: true, message: `Exported your data as ${(args.format ?? 'json').toUpperCase()}.` };

    // G — Agent
    case 'task.create': {
      const description = args.description?.trim();
      if (!description) return fail('Describe the task, for example: SONIC CREATE TASK check the weather in Dhaka and save it to memory.');
      await ctx.createTask(description);
      return { ok: true, message: `Task created for: ${description}` };
    }
    case 'task.run': {
      const task = findTask(ctx, args.id ?? '');
      if (!task) return fail(`No task matched "${args.id}".`);
      if (task.status === 'running') return fail('That task is already running.');
      await ctx.runTask(task.id);
      return { ok: true, message: `Running task "${task.title}".` };
    }
    case 'task.pause': {
      const task = findTask(ctx, args.id ?? '');
      if (!task) return fail(`No task matched "${args.id}".`);
      ctx.set((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, status: 'paused' } : t)) }));
      return { ok: true, message: `Paused "${task.title}". It stops after the current step.` };
    }
    case 'task.resume': {
      const task = findTask(ctx, args.id ?? '');
      if (!task) return fail(`No task matched "${args.id}".`);
      await ctx.runTask(task.id);
      return { ok: true, message: `Resumed "${task.title}".` };
    }
    case 'task.cancel': {
      const task = findTask(ctx, args.id ?? '');
      if (!task) return fail(`No task matched "${args.id}".`);
      const approved = await ctx.confirm(`Cancel task "${task.title}"?`);
      if (!approved) return fail('Cancel aborted.');
      ctx.set((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, status: 'cancelled' } : t)) }));
      return { ok: true, message: `Cancelled "${task.title}".` };
    }
    case 'task.status': {
      const task = findTask(ctx, args.id ?? '');
      if (!task) return fail(`No task matched "${args.id}".`);
      const done = task.steps.filter((s) => s.status === 'done').length;
      return { ok: true, message: `"${task.title}" — ${task.status} (${done}/${task.steps.length} steps).${task.error ? `\nError: ${task.error}` : ''}` };
    }
    case 'task.history': {
      ctx.openPanel('agents');
      if (!ctx.state.tasks.length) return { ok: true, message: 'No tasks yet.' };
      return { ok: true, message: ctx.state.tasks.slice(0, 8).map((t) => `• ${t.title} — ${t.status}`).join('\n') };
    }

    // H — Visual Hub
    case 'visual.open':
      ctx.openPanel('visual');
      return { ok: true, message: 'Visual Hub opened.' };
    case 'visual.analyzeImage':
      ctx.openPanel('visual');
      return { ok: true, message: 'Visual Hub opened — choose an image to analyse with the vision model.' };
    case 'visual.analyzeVideo':
      return fail('No video-understanding provider is configured. Video files can be stored in Visual Hub, but analysis needs a provider that accepts video input.');
    case 'visual.codeEditor':
      ctx.openPanel('developer');
      return { ok: true, message: 'Developer Studio opened.' };
    case 'visual.createWebsite': {
      const description = args.description?.trim();
      if (!description) return fail('Describe the website you want.');
      await ctx.createWebsite(description);
      return { ok: true, message: `Drafting a site for: ${description}` };
    }

    // I — Device
    case 'device.status': {
      const result = await ctx.runSkill('device.status', {});
      return { ok: result.ok, message: result.ok ? result.output : (result.error ?? 'Status unavailable.') };
    }
    case 'device.screenshot': {
      const result = await ctx.captureScreen();
      return { ok: true, message: result };
    }
    case 'device.share': {
      const shared = await ctx.share(args.content ?? '');
      return shared ? { ok: true, message: 'Shared.' } : fail('This browser does not offer a share sheet.');
    }
    case 'device.notifications': {
      if (!('Notification' in window)) return fail('This browser has no notification support.');
      if (Notification.permission === 'default') await Notification.requestPermission();
      ctx.openPanel('reminders');
      return { ok: Notification.permission === 'granted', message: `Notification permission: ${Notification.permission}.` };
    }

    // J — Configuration
    case 'settings.open':
      ctx.openPanel('settings');
      return { ok: true, message: 'Settings opened.' };
    case 'settings.language': {
      const value = (args.language ?? '').toLowerCase();
      const map: Record<string, Settings['language']> = { en: 'en', english: 'en', bn: 'bn', bangla: 'bn', bengali: 'bn', auto: 'auto' };
      const next = map[value];
      if (!next) return fail('Use English, Bengali or Auto.');
      ctx.patchSettings({ language: next });
      return { ok: true, message: `Language set to ${next}.` };
    }
    case 'settings.theme': {
      const value = (args.theme ?? '').toLowerCase();
      if (!['dark', 'light'].includes(value)) return fail('Use dark or light.');
      ctx.patchSettings({ theme: value as 'dark' | 'light' });
      return { ok: true, message: `Theme set to ${value}.` };
    }
    case 'settings.personality': {
      const value = (args.personality ?? '').toLowerCase();
      const found = PERSONALITIES.find((p) => p.id === value);
      if (!found) return fail(`Unknown personality. Choose: ${PERSONALITIES.map((p) => p.id).join(', ')}.`);
      ctx.patchSettings({ personality: found.id });
      return { ok: true, message: `Personality set to ${found.name}.` };
    }
    case 'settings.model': {
      const model = args.model?.trim();
      if (!model) return fail('Provide a model name, for example gemini-2.0-flash.');
      ctx.patchSettings({ selectedModel: model });
      return { ok: true, message: `Model set to ${model}.` };
    }
    case 'api.status': {
      if (!ctx.state.keys.length) return { ok: false, message: 'No API key is configured. Open API Keys and add your own Gemini key to enable real AI replies.' };
      return { ok: true, message: ctx.state.keys.map((k) => `• ${k.label} (${k.provider}) — ${k.lastTest ? (k.lastTest.ok ? 'tested OK' : 'test failed') : 'not tested yet'}`).join('\n') };
    }
    case 'api.test': {
      const message = await ctx.testKey();
      return { ok: /works/i.test(message), message };
    }
    case 'permissions.open':
      ctx.openPanel('permissions');
      return { ok: true, message: 'Permission center opened.' };

    // K — Reminders
    case 'reminder.create': {
      const at = parseWhen(args.when ?? '');
      if (!at) return fail(`I could not read the time "${args.when}". Try 18:30, 5pm, "in 20 minutes" or "tomorrow 9am".`);
      if (!('Notification' in window)) return fail('This browser has no notification support, so reminders cannot alert you.');
      if (Notification.permission === 'default') await Notification.requestPermission();
      ctx.addReminder(args.text ?? 'Reminder', at, 'none');
      return { ok: true, message: `Reminder set for ${new Date(at).toLocaleString()}: ${args.text}${Notification.permission === 'granted' ? '' : ' (notification permission not granted — it will show in Reminders only)'}` };
    }
    case 'reminder.schedule': {
      const details = args.details ?? '';
      const repeat: 'none' | 'daily' | 'weekly' = /daily|every day/i.test(details) ? 'daily' : /weekly|every week/i.test(details) ? 'weekly' : 'none';
      const clock = parseClock((details.match(/(\d{1,2}:\d{2}\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm))/i) ?? [''])[0]);
      if (!clock) return fail('Include a time, for example: SONIC CREATE SCHEDULE daily standup at 09:00.');
      const now = new Date();
      const at = new Date(now);
      at.setHours(clock.hours, clock.minutes, 0, 0);
      if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
      const text = details.replace(/\s*(daily|weekly|every day|every week|at\s+\S+)/gi, '').trim() || 'Scheduled task';
      if (Notification.permission === 'default') await Notification.requestPermission();
      ctx.addReminder(text, at.getTime(), repeat);
      return { ok: true, message: `Schedule created: ${text} — ${repeat}, first at ${at.toLocaleString()}.` };
    }
    case 'reminder.show':
      ctx.openPanel('reminders');
      return { ok: true, message: ctx.state.reminders.length ? ctx.state.reminders.map((r) => `• ${r.text} — ${new Date(r.at).toLocaleString()}${r.enabled ? '' : ' (disabled)'}`).join('\n') : 'No reminders yet.' };
    case 'reminder.cancel': {
      const reminder = ctx.state.reminders.find((r) => r.id === args.id);
      if (!reminder) return fail(`No reminder with id "${args.id}".`);
      const approved = await ctx.confirm(`Cancel reminder "${reminder.text}"?`);
      if (!approved) return fail('Cancel aborted.');
      ctx.set((prev) => ({ ...prev, reminders: prev.reminders.filter((r) => r.id !== reminder.id) }));
      return { ok: true, message: 'Reminder cancelled.' };
    }

    default:
      return fail(`The command "${command.id}" has no handler yet.`);
  }
}

/** Returns true when the input was a command (or natural-language command) and was handled. */
export async function handleInput(input: string, ctx: CommandContext): Promise<boolean> {
  const text = input.trim();
  if (!text) return false;

  if (looksLikeCommand(text)) {
    const parsed = parseCommand(text);
    if (!parsed) {
      ctx.pushMessage({
        role: 'assistant',
        text: 'I do not recognise that command. Type SONIC HELP to see every command, or just ask in plain language.',
      });
      return true;
    }
    const outcome = await executeCommand(parsed, ctx);
    ctx.pushMessage({ role: 'assistant', text: outcome.message, error: !outcome.ok });
    ctx.log('command', `${parsed.id}: ${outcome.ok ? 'ok' : 'failed'}`, outcome.ok);
    ctx.setMood?.(outcome.ok ? 'happy' : 'sad');
    if (!outcome.ok) ctx.setAvatar('error');
    if (outcome.ok && !ctx.state.settings.muted) ctx.speak(outcome.message);
    return true;
  }

  const intent = detectIntent(text);
  if (intent) {
    const outcome = await executeCommand(intent, ctx);
    ctx.pushMessage({ role: 'assistant', text: outcome.message, error: !outcome.ok });
    ctx.log('intent', `${intent.id}: ${outcome.ok ? 'ok' : 'failed'}`, outcome.ok);
    ctx.setMood?.(outcome.ok ? 'happy' : 'sad');
    if (!outcome.ok) ctx.setAvatar('error');
    if (outcome.ok && !ctx.state.settings.muted) ctx.speak(outcome.message);
    return true;
  }

  return false;
}
