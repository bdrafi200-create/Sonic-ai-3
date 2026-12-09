/**
 * Unified command system — specification + parser.
 *
 * Every alias below is matched against the whole message (after an optional
 * "sonic" / "hey sonic" prefix), so ordinary sentences such as
 * "what is the status of this project?" are never swallowed as commands.
 *
 * Parsing is pure and unit-tested; execution lives in `execute.ts` and only
 * uses real handlers (stores, skills, navigation, browser APIs).
 */

export type CommandGroup =
  | 'general'
  | 'voice'
  | 'memory'
  | 'apps'
  | 'web'
  | 'files'
  | 'agent'
  | 'visual'
  | 'device'
  | 'config'
  | 'reminders';

export interface CommandSpec {
  id: string;
  group: CommandGroup;
  /** Display form, e.g. `SONIC REMEMBER [information]`. */
  usage: string;
  /** Lowercase patterns; `[placeholder]` captures the rest of the message. */
  aliases: string[];
  summary: string;
}

export const COMMAND_SPECS: CommandSpec[] = [
  { id: 'help', group: 'general', usage: 'SONIC HELP', aliases: ['help', 'commands', 'what can you do'], summary: 'List every command and its handler.' },
  { id: 'status', group: 'general', usage: 'SONIC STATUS', aliases: ['status', 'system status'], summary: 'Model, key, memory, reminder and task status.' },
  { id: 'about', group: 'general', usage: 'SONIC ABOUT', aliases: ['about'], summary: 'What this build is and what it cannot do.' },
  { id: 'stop', group: 'general', usage: 'SONIC STOP', aliases: ['stop', 'cancel', 'stop listening', 'stop speaking'], summary: 'Stop generation and speech immediately.' },

  { id: 'listen', group: 'voice', usage: 'SONIC LISTEN', aliases: ['listen', 'start listening'], summary: 'Open the assistant and start microphone input.' },
  { id: 'mute', group: 'voice', usage: 'SONIC MUTE', aliases: ['mute'], summary: 'Turn spoken replies off.' },
  { id: 'unmute', group: 'voice', usage: 'SONIC UNMUTE', aliases: ['unmute'], summary: 'Turn spoken replies on.' },
  { id: 'voice-settings', group: 'voice', usage: 'SONIC VOICE SETTINGS', aliases: ['voice settings', 'voice'], summary: 'Open voice configuration.' },

  { id: 'remember', group: 'memory', usage: 'SONIC REMEMBER [information]', aliases: ['remember [information]'], summary: 'Save an approved fact to local memory.' },
  { id: 'search-memory', group: 'memory', usage: 'SONIC SEARCH MEMORY [query]', aliases: ['search memory [query]', 'find memory [query]', 'what do you remember about [query]'], summary: 'Keyword search over stored memories.' },
  { id: 'show-memory', group: 'memory', usage: 'SONIC SHOW MEMORY', aliases: ['show memory', 'open memory'], summary: 'Open the memory manager.' },
  { id: 'clear-memory', group: 'memory', usage: 'SONIC CLEAR MEMORY', aliases: ['clear memory'], summary: 'Open memory so you can delete entries yourself.' },

  { id: 'open-app', group: 'apps', usage: 'SONIC OPEN APP [app name]', aliases: ['open app [name]', 'launch app [name]', 'find app [name]', 'app status [name]'], summary: 'Launch an app through the native bridge when one is installed.' },

  { id: 'search-web', group: 'web', usage: 'SONIC SEARCH [query]', aliases: ['search [query]', 'find information [query]'], summary: 'Open a real web search in a new tab.' },
  { id: 'open-website', group: 'web', usage: 'SONIC OPEN WEBSITE [url]', aliases: ['open website [url]', 'open url [url]', 'open site [url]'], summary: 'Open a URL in a new tab.' },

  { id: 'read-document', group: 'files', usage: 'SONIC READ DOCUMENT', aliases: ['read document', 'summarize document', 'open file'], summary: 'Send you to the Visual Hub document reader.' },
  { id: 'export', group: 'files', usage: 'SONIC EXPORT', aliases: ['export', 'export data'], summary: 'Open the data export panel.' },

  { id: 'open-agent', group: 'agent', usage: 'SONIC OPEN AGENT', aliases: ['open agent', 'agents'], summary: 'Open the autonomous agent.' },
  { id: 'task-status', group: 'agent', usage: 'SONIC TASK STATUS', aliases: ['task status', 'task history', 'show tasks'], summary: 'Report every agent task and its steps.' },

  { id: 'open-visual', group: 'visual', usage: 'SONIC OPEN VISUAL HUB', aliases: ['open visual hub', 'visual hub', 'analyze image'], summary: 'Open vision, generation and documents.' },
  { id: 'open-code', group: 'visual', usage: 'SONIC OPEN CODE EDITOR', aliases: ['open code editor', 'code editor'], summary: 'Open the developer studio.' },

  { id: 'device-status', group: 'device', usage: 'SONIC DEVICE STATUS', aliases: ['device status'], summary: 'Report real device capabilities.' },
  { id: 'share', group: 'device', usage: 'SONIC SHARE [content]', aliases: ['share [content]'], summary: 'Use the system share sheet.' },
  { id: 'screenshot', group: 'device', usage: 'SONIC TAKE SCREENSHOT', aliases: ['take screenshot', 'screenshot'], summary: 'Explains why a browser cannot capture the screen.' },
  { id: 'notifications', group: 'device', usage: 'SONIC OPEN NOTIFICATIONS', aliases: ['open notifications', 'notifications'], summary: 'Explain where the notification drawer lives.' },

  { id: 'open-settings', group: 'config', usage: 'SONIC OPEN SETTINGS', aliases: ['open settings', 'settings', 'config'], summary: 'Open settings.' },
  { id: 'permissions', group: 'config', usage: 'SONIC PERMISSIONS', aliases: ['permissions', 'permission center'], summary: 'Open the security and permission centre.' },
  { id: 'set-language', group: 'config', usage: 'SONIC SET LANGUAGE [language]', aliases: ['set language [language]'], summary: 'Switch voice language (English / বাংলা).' },
  { id: 'set-theme', group: 'config', usage: 'SONIC SET THEME [theme]', aliases: ['set theme [theme]'], summary: 'Only the dark holographic theme exists.' },
  { id: 'set-personality', group: 'config', usage: 'SONIC SET PERSONALITY [personality]', aliases: ['set personality [personality]', 'set persona [personality]'], summary: 'Pick a persona preset.' },
  { id: 'set-model', group: 'config', usage: 'SONIC SET MODEL [model]', aliases: ['set model [model]'], summary: 'Select the Gemini model.' },
  { id: 'api-status', group: 'config', usage: 'SONIC API STATUS', aliases: ['api status', 'key status'], summary: 'Report whether a key is stored.' },
  { id: 'test-api', group: 'config', usage: 'SONIC TEST API', aliases: ['test api', 'test key', 'test connection'], summary: 'Send one small real request with your key.' },

  { id: 'remind', group: 'reminders', usage: 'SONIC REMIND ME [task] AT [time]', aliases: ['remind me [details]', 'remind [details]', 'create schedule [details]'], summary: 'Create a local reminder (fires while the app is open).' },
  { id: 'show-reminders', group: 'reminders', usage: 'SONIC SHOW REMINDERS', aliases: ['show reminders', 'reminders'], summary: 'List scheduled reminders.' },
  { id: 'cancel-reminder', group: 'reminders', usage: 'SONIC CANCEL REMINDER [id or number]', aliases: ['cancel reminder [id]', 'delete reminder [id]'], summary: 'Cancel a reminder by id or list number.' },
];

export interface ParsedCommand {
  id: string;
  /** Captured placeholder text (empty when the alias has none). */
  arg: string;
  raw: string;
}

interface CompiledAlias {
  id: string;
  regex: RegExp;
  hasParam: boolean;
  literalLength: number;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Longest, most specific alias wins ("search memory x" before "search x"). */
const COMPILED: CompiledAlias[] = COMMAND_SPECS.flatMap((spec) =>
  spec.aliases.map((alias) => {
    const hasParam = alias.includes('[');
    const pattern = escapeRegex(alias).replace(/\\\[[^\]]+\\\]/, '(.+?)');
    return {
      id: spec.id,
      regex: new RegExp(`^${pattern}$`, 'i'),
      hasParam,
      literalLength: alias.replace(/\[[^\]]+\]/, '').length,
    };
  }),
).sort((a, b) => b.literalLength - a.literalLength);

function normalize(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.!?]+$/, '');
}

/**
 * Returns the parsed command, or null when the message is ordinary chat.
 * A leading "sonic" / "hey sonic" prefix is optional but always allowed.
 */
export function parseCommand(input: string): ParsedCommand | null {
  if (!input.trim()) return null;
  let text = normalize(input);
  const prefixed = /^(?:hey\s+)?sonic[\s,:]+/i.test(text);
  if (prefixed) text = normalize(text.replace(/^(?:hey\s+)?sonic[\s,:]+/i, ''));
  if (!text) return null;

  for (const alias of COMPILED) {
    const match = alias.regex.exec(text);
    if (!match) continue;
    const arg = (match[1] ?? '').trim();
    if (alias.hasParam && !arg) continue;
    return { id: alias.id, arg, raw: input.trim() };
  }

  // With an explicit "sonic" prefix, an unknown verb is still reported as a
  // failed command rather than being sent to the model.
  return prefixed ? { id: 'unknown', arg: text, raw: input.trim() } : null;
}

export function commandHelp(): string {
  const groups = new Map<CommandGroup, CommandSpec[]>();
  for (const spec of COMMAND_SPECS) {
    groups.set(spec.group, [...(groups.get(spec.group) ?? []), spec]);
  }
  const blocks = [...groups.entries()].map(([group, specs]) => {
    const lines = specs.map((spec) => `- \`${spec.usage}\` — ${spec.summary}`);
    return `**${group.toUpperCase()}**\n${lines.join('\n')}`;
  });
  return `### SONIC commands\nType a command, with or without the "SONIC" prefix. Ordinary sentences still go to the assistant.\n\n${blocks.join('\n\n')}`;
}

export function specFor(id: string): CommandSpec | undefined {
  return COMMAND_SPECS.find((spec) => spec.id === id);
}
