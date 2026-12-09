import { MODELS, PERSONAS } from '../ai/brain';
import { createGeminiProvider } from '../ai/gemini';
import { capabilityReport, detectPlatform, getNativeBridge } from '../device/bridge';
import { listMemories, saveMemory, searchMemories } from '../memory/memoryStore';
import { addReminder, deleteReminder, listReminders } from '../reminders/store';
import { formatWhen, parseWhen } from '../reminders/time';
import { getApiKey, getVaultMeta, hasApiKey, maskKey } from '../security/vault';
import { cancelSpeech } from '../voice/speech';
import { useRuntime } from '../../store/useRuntime';
import { useSettings } from '../../store/useSettings';
import { commandHelp, type ParsedCommand } from './spec';
import { hostNavigate, hostStopChat } from './host';

type Handler = (arg: string) => Promise<string>;

function openExternal(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}

function normalizeUrl(value: string): string | null {
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

async function statusReport(): Promise<string> {
  const settings = useSettings.getState();
  const runtime = useRuntime.getState();
  const key = await hasApiKey();
  const meta = await getVaultMeta();
  const memories = await listMemories();
  const reminders = (await listReminders()).filter((reminder) => reminder.enabled);
  const bridge = getNativeBridge();
  const tasks = runtime.tasks;
  return [
    '### System status',
    `- **Model:** ${settings.model}${settings.demoMode ? ' (demo mode is on — replies are labelled simulations)' : ''}`,
    `- **API key:** ${key ? `stored (${meta?.persistence ?? 'persistent'})` : 'not configured'}`,
    `- **Memory:** ${memories.length} entr${memories.length === 1 ? 'y' : 'ies'}${settings.memoryEnabled ? '' : ' (retrieval disabled)'}`,
    `- **Reminders:** ${reminders.length} active`,
    `- **Agent tasks:** ${tasks.length}`,
    `- **Platform:** ${detectPlatform()}${bridge ? ` · native bridge v${bridge.version}` : ' · no native bridge'}`,
    `- **Voice:** ${runtime.voiceState}, spoken replies ${settings.voice.autoSpeak ? 'on' : 'off'} (${settings.voice.lang})`,
  ].join('\n');
}

const handlers: Record<string, Handler> = {
  help: async () => commandHelp(),

  status: statusReport,

  about: async () =>
    [
      '**SONIC AI ULTIMATE** — a local-first personal assistant.',
      '',
      '- Runs entirely in this app: conversations, memory, projects, tasks and your API key stay on this device (IndexedDB / localStorage).',
      '- AI requests go only to Google Gemini with your own key; there is no server in between.',
      '- Native device control (launching apps, screen capture, input injection) needs the Android/Tauri bridge documented in `docs/NATIVE.md`; without it those actions report as unavailable instead of pretending.',
      '- No paid plan is ever started automatically. Free-tier limits surface as real errors.',
    ].join('\n'),

  stop: async () => {
    hostStopChat();
    cancelSpeech();
    useRuntime.getState().setVoiceState('idle');
    return 'Stopped generation and speech.';
  },

  listen: async () => {
    const recognition =
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!recognition) {
      return 'This browser has no speech recognition (Firefox has none). Chrome, Edge or Android Chrome work.';
    }
    useRuntime.getState().requestListen();
    hostNavigate('/assistant');
    return 'Opening the assistant and starting the microphone.';
  },

  mute: async () => {
    useSettings.getState().updateVoice({ autoSpeak: false });
    cancelSpeech();
    useRuntime.getState().setVoiceState('idle');
    return 'Spoken replies are off.';
  },

  unmute: async () => {
    useSettings.getState().updateVoice({ autoSpeak: true });
    return 'Spoken replies are on — I will read answers aloud.';
  },

  'voice-settings': async () => {
    hostNavigate('/settings');
    return 'Voice language, rate, pitch and voice selection are in Settings.';
  },

  remember: async (arg) => {
    const settings = useSettings.getState();
    if (!settings.memoryEnabled) return 'Memory is switched off in Settings → Privacy, so I did not save that.';
    if (!arg.trim()) return 'Usage: `SONIC REMEMBER [information]`.';
    await saveMemory({ text: arg, kind: 'fact', source: 'command' });
    useRuntime.getState().log('memory', `Saved a memory from a command: ${arg.slice(0, 80)}`);
    return `Saved to local memory: “${arg}”`;
  },

  'search-memory': async (arg) => {
    const results = await searchMemories(arg);
    if (results.length === 0) return `Nothing stored matches “${arg}”.`;
    const lines = results.slice(0, 8).map((memory) => `- ${memory.text} _(${memory.kind}, ${new Date(memory.updatedAt).toLocaleDateString()})_`);
    return `**${results.length} match${results.length === 1 ? '' : 'es'} for “${arg}”**\n${lines.join('\n')}`;
  },

  'show-memory': async () => {
    hostNavigate('/memory');
    return 'Opening the memory manager — you can edit, pin, export or delete everything there.';
  },

  'clear-memory': async () => {
    hostNavigate('/memory');
    return 'Memory is only cleared from the Memory page, where you confirm the deletion. Nothing was removed.';
  },

  'open-app': async (arg) => {
    const bridge = getNativeBridge();
    if (!bridge?.launchApp) {
      return 'Launching apps needs the native Android/Tauri shell. This browser build has no bridge, so nothing was launched.';
    }
    const result = await bridge.launchApp(arg);
    return result.ok ? `Launched **${arg}**.` : `Could not launch **${arg}**: ${result.message}`;
  },

  'search-web': async (arg) => {
    if (!arg.trim()) return 'Usage: `SONIC SEARCH [query]`.';
    openExternal(`https://www.google.com/search?q=${encodeURIComponent(arg)}`);
    return `Opened a web search for “${arg}” in a new tab. A page cannot read another site's results, so I cannot quote them.`;
  },

  'open-website': async (arg) => {
    const url = normalizeUrl(arg);
    if (!url) return `“${arg}” is not a valid http(s) address.`;
    openExternal(url);
    return `Opened ${url} in a new tab.`;
  },

  'read-document': async () => {
    hostNavigate('/visual');
    return 'Opening the Visual Hub — attach a PDF, DOCX, TXT, CSV, JSON or image there and ask about it.';
  },

  export: async () => {
    hostNavigate('/settings');
    return 'Data export lives in Settings → Privacy & backup.';
  },

  'open-agent': async () => {
    hostNavigate('/agent');
    return 'Opening the autonomous agent.';
  },

  'task-status': async () => {
    const tasks = useRuntime.getState().tasks;
    if (tasks.length === 0) return 'No agent tasks yet. Describe a goal on the Agent page to create one.';
    const lines = tasks.map((task) => {
      const done = task.steps.filter((step) => step.status === 'done').length;
      return `- **${task.goal.slice(0, 70)}** — ${task.status} (${done}/${task.steps.length} steps)`;
    });
    return `**${tasks.length} task${tasks.length === 1 ? '' : 's'}**\n${lines.join('\n')}`;
  },

  'open-visual': async () => {
    hostNavigate('/visual');
    return 'Opening the Visual Hub.';
  },

  'open-code': async () => {
    hostNavigate('/developer');
    return 'Opening the developer studio.';
  },

  'device-status': async () => {
    const capabilities = capabilityReport();
    const bridge = getNativeBridge();
    const lines = capabilities.map((capability) => `- ${capability.available ? '✅' : '⛔'} **${capability.label}** — ${capability.detail}`);
    return `**Platform:** ${detectPlatform()} · native bridge ${bridge ? `v${bridge.version}` : 'absent'}\n${lines.join('\n')}`;
  },

  share: async (arg) => {
    if (!arg.trim()) return 'Usage: `SONIC SHARE [content]`.';
    const nav = navigator as Navigator & { share?: (data: { text: string }) => Promise<void> };
    if (!nav.share) return 'This browser has no share sheet. You can copy the text from the message instead.';
    try {
      await nav.share({ text: arg });
      return 'Share sheet opened.';
    } catch {
      return 'Share was cancelled.';
    }
  },

  screenshot: async () =>
    'A web page cannot capture the screen; that needs the native bridge with screen-capture permission. Nothing was captured.',

  notifications: async () => {
    hostNavigate('/');
    return 'The notification drawer is behind the bell in the header. Opening the dashboard.';
  },

  'open-settings': async () => {
    hostNavigate('/settings');
    return 'Opening settings.';
  },

  permissions: async () => {
    hostNavigate('/security');
    return 'Opening the security centre with the permission and audit panels.';
  },

  'set-language': async (arg) => {
    const value = arg.toLowerCase();
    const settings = useSettings.getState();
    if (/^(bn|bangla|bengali|বাংলা)/.test(value)) {
      settings.updateVoice({ lang: 'bn-BD' });
      settings.update({ language: 'bn' });
      return 'Voice language set to বাংলা (bn-BD). System voices vary by device.';
    }
    if (/^(en|english)/.test(value)) {
      settings.updateVoice({ lang: 'en-US' });
      settings.update({ language: 'en' });
      return 'Voice language set to English (en-US).';
    }
    return 'Use `SONIC SET LANGUAGE English` or `SONIC SET LANGUAGE বাংলা`.';
  },

  'set-theme': async () => 'This build has a single dark holographic theme; no other theme is implemented.',

  'set-personality': async (arg) => {
    const value = arg.toLowerCase();
    const map: Record<string, (typeof PERSONAS)[number]['id']> = {
      friendly: 'sonic',
      calm: 'sonic',
      sonic: 'sonic',
      smart: 'mentor',
      mentor: 'mentor',
      teacher: 'mentor',
      professional: 'engineer',
      engineer: 'engineer',
      technical: 'engineer',
      concise: 'concise',
      brief: 'concise',
      funny: 'mentor',
      formal: 'engineer',
      custom: 'custom',
    };
    const id = map[value];
    if (!id) return `Unknown personality “${arg}”. Try friendly, smart, professional, concise or custom.`;
    useSettings.getState().update({ persona: id });
    const label = PERSONAS.find((persona) => persona.id === id)?.label ?? id;
    return `Personality set to **${label}**.`;
  },

  'set-model': async (arg) => {
    const value = arg.toLowerCase().replace(/^gemini\s+/, 'gemini-');
    const model =
      MODELS.find((item) => item.id === value) ??
      MODELS.find((item) => item.id.includes(value.replace(/\s+/g, '-')) || item.label.toLowerCase().includes(arg.toLowerCase()));
    if (!model) {
      return `Unknown model “${arg}”. Available: ${MODELS.map((item) => item.id).join(', ')}.`;
    }
    useSettings.getState().update({ model: model.id });
    return `Model set to **${model.label}**.`;
  },

  'api-status': async () => {
    const key = await getApiKey();
    const meta = await getVaultMeta();
    if (!key) return 'No API key stored. Add your own Gemini key in Settings → AI provider.';
    return `A key is stored (${maskKey(key)}, ${meta?.persistence ?? 'persistent'}). Use \`SONIC TEST API\` to verify it.`;
  },

  'test-api': async () => {
    if (!(await hasApiKey())) return 'No API key stored yet, so there is nothing to test.';
    const settings = useSettings.getState();
    const provider = createGeminiProvider(getApiKey);
    const started = Date.now();
    try {
      const result = await provider.chat({
        history: [{ role: 'user', text: 'Reply with the single word OK.' }],
        model: settings.model,
        maxTokens: 16,
        temperature: 0,
      });
      useRuntime.getState().log('ai', `API test succeeded with ${result.model}`);
      return `✅ The key works — ${result.model} answered in ${Date.now() - started} ms.`;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error.';
      useRuntime.getState().log('ai', `API test failed: ${message}`, 'error');
      return `❌ API test failed: ${message}`;
    }
  },

  remind: async (arg) => {
    let text = arg.trim();
    let when: number | null = null;

    const split = text.match(/^(.*?)\s+(?:at|@)\s+(.+)$/i);
    if (split) {
      text = split[1];
      when = parseWhen(split[2]);
    }
    if (!when) {
      const relative = text.match(/\bin\s+\d{1,4}\s*(?:second|sec|minute|min|hour|hr)s?\b/i);
      if (relative) {
        when = parseWhen(relative[0]);
        text = text.replace(relative[0], '').replace(/\s+/g, ' ').trim();
      }
    }
    if (!when) {
      return 'I could not read a time. Try `SONIC REMIND ME drink water AT 18:30` or `SONIC REMIND ME stretch IN 20 MINUTES`.';
    }
    const reminder = await addReminder({ text: text || 'Reminder', at: when });
    useRuntime.getState().log('system', `Reminder scheduled for ${formatWhen(reminder.at)}`);
    return `Reminder set for **${formatWhen(reminder.at)}**: “${reminder.text}”. It fires while this app is open in a tab.`;
  },

  'show-reminders': async () => {
    const reminders = await listReminders();
    if (reminders.length === 0) return 'No reminders scheduled.';
    const lines = reminders.map(
      (reminder, index) =>
        `${index + 1}. ${reminder.enabled ? '⏰' : '⏸️'} **${reminder.text}** — ${formatWhen(reminder.at)}${reminder.repeat !== 'none' ? ` (${reminder.repeat})` : ''}`,
    );
    return `**${reminders.length} reminder${reminders.length === 1 ? '' : 's'}**\n${lines.join('\n')}\n\nManage them on the Reminders page.`;
  },

  'cancel-reminder': async (arg) => {
    const reminders = await listReminders();
    const index = Number(arg);
    const target =
      reminders.find((reminder) => reminder.id === arg) ??
      (Number.isInteger(index) && index > 0 ? reminders[index - 1] : undefined) ??
      reminders.find((reminder) => arg.length >= 4 && reminder.id.startsWith(arg));
    if (!target) return `No reminder matches “${arg}”. Use \`SONIC SHOW REMINDERS\` to see the numbered list.`;
    await deleteReminder(target.id);
    return `Cancelled “${target.text}”.`;
  },
};

export async function runCommand(parsed: ParsedCommand): Promise<string> {
  if (parsed.id === 'unknown') {
    return `No handler for **“${parsed.arg}”**. Type \`SONIC HELP\` for the commands that are really implemented.`;
  }
  const handler = handlers[parsed.id];
  if (!handler) return `The command \`${parsed.id}\` has no handler in this build.`;
  try {
    return await handler(parsed.arg);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error.';
    useRuntime.getState().log('system', `Command ${parsed.id} failed: ${message}`, 'error');
    return `Command failed: ${message}`;
  }
}
