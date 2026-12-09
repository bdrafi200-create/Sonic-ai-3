/**
 * Unified command interpreter.
 *
 * Every command is declared once here with its id, group, natural-language
 * example, captured parameters, permission requirement and confirmation rule.
 * The same table drives parsing, the in-app command reference and the tests.
 */
export type CommandGroup = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K';

export interface CommandRule {
  id: string;
  group: CommandGroup;
  title: string;
  example: string;
  re: RegExp;
  args?: string[];
  needsConfirm?: boolean;
  permission?: string;
  platform?: 'web' | 'android' | 'pc';
}

export interface ParsedCommand {
  id: string;
  group: CommandGroup;
  title: string;
  args: Record<string, string>;
  raw: string;
  source: 'command' | 'natural';
  needsConfirm: boolean;
  permission?: string;
}

export const GROUP_TITLES: Record<CommandGroup, string> = {
  A: 'General', B: 'Voice', C: 'Memory', D: 'Apps', E: 'Web', F: 'Files',
  G: 'Agent', H: 'Visual Hub', I: 'Device', J: 'Configuration', K: 'Reminders',
};

export const RULES: CommandRule[] = [
  // A — General
  { id: 'general.help', group: 'A', title: 'Show help', example: 'SONIC HELP', re: /^sonic\s+help$/i },
  { id: 'general.status', group: 'A', title: 'System status', example: 'SONIC STATUS', re: /^sonic\s+status$/i },
  { id: 'general.about', group: 'A', title: 'About SONIC AI', example: 'SONIC ABOUT', re: /^sonic\s+about$/i },
  { id: 'general.stop', group: 'A', title: 'Stop current activity', example: 'SONIC STOP', re: /^sonic\s+stop$/i },
  { id: 'general.pause', group: 'A', title: 'Pause current activity', example: 'SONIC PAUSE', re: /^sonic\s+pause$/i },
  { id: 'general.rest', group: 'A', title: 'Rest the avatar', example: 'SONIC REST', re: /^sonic\s+(?:rest|sleep)$/i },
  { id: 'general.cancel', group: 'A', title: 'Cancel current activity', example: 'SONIC CANCEL', re: /^sonic\s+cancel$/i },
  { id: 'general.restart', group: 'A', title: 'Restart session', example: 'SONIC RESTART', re: /^sonic\s+restart$/i, needsConfirm: true },

  // B — Voice
  { id: 'voice.stopListening', group: 'B', title: 'Stop listening', example: 'SONIC STOP LISTENING', re: /^sonic\s+stop\s+listening$/i },
  { id: 'voice.listen', group: 'B', title: 'Start listening', example: 'SONIC LISTEN', re: /^sonic\s+listen$/i, permission: 'microphone' },
  { id: 'voice.speak', group: 'B', title: 'Speak the last reply', example: 'SONIC SPEAK', re: /^sonic\s+speak$/i },
  { id: 'voice.mute', group: 'B', title: 'Mute voice output', example: 'SONIC MUTE', re: /^sonic\s+mute$/i },
  { id: 'voice.unmute', group: 'B', title: 'Unmute voice output', example: 'SONIC UNMUTE', re: /^sonic\s+unmute$/i },
  { id: 'voice.settings', group: 'B', title: 'Open voice settings', example: 'SONIC VOICE SETTINGS', re: /^sonic\s+voice\s+settings$/i },

  // C — Memory
  { id: 'memory.remember', group: 'C', title: 'Save a memory', example: 'SONIC REMEMBER I prefer tea', re: /^sonic\s+remember\s+(.+)$/i, args: ['content'] },
  { id: 'memory.search', group: 'C', title: 'Search memory', example: 'SONIC SEARCH MEMORY project', re: /^sonic\s+search\s+memory\s+(.+)$/i, args: ['query'] },
  { id: 'memory.edit', group: 'C', title: 'Edit a memory', example: 'SONIC EDIT MEMORY mem_123', re: /^sonic\s+edit\s+memory\s+(\S+)$/i, args: ['id'] },
  { id: 'memory.delete', group: 'C', title: 'Delete a memory', example: 'SONIC DELETE MEMORY mem_123', re: /^sonic\s+delete\s+memory\s+(\S+)$/i, args: ['id'], needsConfirm: true },
  { id: 'memory.show', group: 'C', title: 'Show memory', example: 'SONIC SHOW MEMORY', re: /^sonic\s+show\s+memory$/i },
  { id: 'memory.clear', group: 'C', title: 'Clear memory', example: 'SONIC CLEAR MEMORY', re: /^sonic\s+clear\s+memory$/i, needsConfirm: true },

  // D — Apps
  { id: 'apps.open', group: 'D', title: 'Open an app', example: 'SONIC OPEN APP WhatsApp', re: /^sonic\s+open\s+app\s+(.+)$/i, args: ['app'], permission: 'android_app_launch', platform: 'android' },
  { id: 'apps.close', group: 'D', title: 'Close an app', example: 'SONIC CLOSE APP Chrome', re: /^sonic\s+close\s+app\s+(.+)$/i, args: ['app'], permission: 'android_app_launch', platform: 'android' },
  { id: 'apps.find', group: 'D', title: 'Find an app', example: 'SONIC FIND APP camera', re: /^sonic\s+find\s+app\s+(.+)$/i, args: ['app'], permission: 'android_app_launch', platform: 'android' },
  { id: 'apps.status', group: 'D', title: 'App status', example: 'SONIC APP STATUS Chrome', re: /^sonic\s+app\s+status\s+(.+)$/i, args: ['app'], permission: 'android_app_launch', platform: 'android' },

  // E — Web
  { id: 'web.search', group: 'E', title: 'Search the web', example: 'SONIC SEARCH weather Dhaka', re: /^sonic\s+search\s+(?!memory\b|files\b)(.+)$/i, args: ['query'] },
  { id: 'web.open', group: 'E', title: 'Open a website', example: 'SONIC OPEN WEBSITE example.com', re: /^sonic\s+open\s+website\s+(.+)$/i, args: ['url'] },
  { id: 'web.summarize', group: 'E', title: 'Summarize the page', example: 'SONIC SUMMARIZE PAGE', re: /^sonic\s+summari[sz]e\s+page$/i },
  { id: 'web.find', group: 'E', title: 'Find information', example: 'SONIC FIND INFORMATION solar panels', re: /^sonic\s+find\s+information\s+(.+)$/i, args: ['query'] },

  // F — Files
  { id: 'files.open', group: 'F', title: 'Open a file', example: 'SONIC OPEN FILE report.pdf', re: /^sonic\s+open\s+file\s+(.+)$/i, args: ['file'] },
  { id: 'files.search', group: 'F', title: 'Search files', example: 'SONIC SEARCH FILES invoice', re: /^sonic\s+search\s+files\s+(.+)$/i, args: ['query'] },
  { id: 'files.read', group: 'F', title: 'Read a document', example: 'SONIC READ DOCUMENT notes.txt', re: /^sonic\s+read\s+document\s+(.+)$/i, args: ['file'] },
  { id: 'files.summarize', group: 'F', title: 'Summarize a document', example: 'SONIC SUMMARIZE DOCUMENT report.pdf', re: /^sonic\s+summari[sz]e\s+document\s+(.+)$/i, args: ['file'] },
  { id: 'files.export', group: 'F', title: 'Export data', example: 'SONIC EXPORT JSON', re: /^sonic\s+export\s+(.+)$/i, args: ['format'] },

  // G — Agent
  { id: 'task.create', group: 'G', title: 'Create a task', example: 'SONIC CREATE TASK plan my week', re: /^sonic\s+create\s+task\s+(.+)$/i, args: ['description'] },
  { id: 'task.run', group: 'G', title: 'Run a task', example: 'SONIC RUN TASK task_123', re: /^sonic\s+run\s+task\s+(.+)$/i, args: ['id'] },
  { id: 'task.pause', group: 'G', title: 'Pause a task', example: 'SONIC PAUSE TASK task_123', re: /^sonic\s+pause\s+task\s+(.+)$/i, args: ['id'] },
  { id: 'task.resume', group: 'G', title: 'Resume a task', example: 'SONIC RESUME TASK task_123', re: /^sonic\s+resume\s+task\s+(.+)$/i, args: ['id'] },
  { id: 'task.cancel', group: 'G', title: 'Cancel a task', example: 'SONIC CANCEL TASK task_123', re: /^sonic\s+cancel\s+task\s+(.+)$/i, args: ['id'], needsConfirm: true },
  { id: 'task.status', group: 'G', title: 'Task status', example: 'SONIC TASK STATUS task_123', re: /^sonic\s+task\s+status\s+(.+)$/i, args: ['id'] },
  { id: 'task.history', group: 'G', title: 'Task history', example: 'SONIC TASK HISTORY', re: /^sonic\s+task\s+history$/i },

  // H — Visual Hub
  { id: 'visual.open', group: 'H', title: 'Open Visual Hub', example: 'SONIC OPEN VISUAL HUB', re: /^sonic\s+open\s+visual\s+hub$/i },
  { id: 'visual.analyzeImage', group: 'H', title: 'Analyze an image', example: 'SONIC ANALYZE IMAGE photo.jpg', re: /^sonic\s+analy[sz]e\s+image\s+(.+)$/i, args: ['file'] },
  { id: 'visual.analyzeVideo', group: 'H', title: 'Analyze a video', example: 'SONIC ANALYZE VIDEO clip.mp4', re: /^sonic\s+analy[sz]e\s+video\s+(.+)$/i, args: ['file'] },
  { id: 'visual.codeEditor', group: 'H', title: 'Open code editor', example: 'SONIC OPEN CODE EDITOR', re: /^sonic\s+open\s+code\s+editor$/i },
  { id: 'visual.createWebsite', group: 'H', title: 'Create a website', example: 'SONIC CREATE WEBSITE landing page for a bakery', re: /^sonic\s+create\s+website\s+(.+)$/i, args: ['description'] },

  // I — Device
  { id: 'device.status', group: 'I', title: 'Device status', example: 'SONIC DEVICE STATUS', re: /^sonic\s+device\s+status$/i },
  { id: 'device.screenshot', group: 'I', title: 'Take a screenshot', example: 'SONIC TAKE SCREENSHOT', re: /^sonic\s+take\s+screenshot$/i, permission: 'screen_capture' },
  { id: 'device.share', group: 'I', title: 'Share content', example: 'SONIC SHARE my notes', re: /^sonic\s+share\s+(.+)$/i, args: ['content'], permission: 'share' },
  { id: 'device.notifications', group: 'I', title: 'Open notifications', example: 'SONIC OPEN NOTIFICATIONS', re: /^sonic\s+open\s+notifications$/i, permission: 'notifications' },

  // J — Configuration
  { id: 'settings.open', group: 'J', title: 'Open settings', example: 'SONIC OPEN SETTINGS', re: /^sonic\s+open\s+settings$/i },
  { id: 'settings.language', group: 'J', title: 'Set language', example: 'SONIC SET LANGUAGE bn', re: /^sonic\s+set\s+language\s+(.+)$/i, args: ['language'] },
  { id: 'settings.theme', group: 'J', title: 'Set theme', example: 'SONIC SET THEME light', re: /^sonic\s+set\s+theme\s+(.+)$/i, args: ['theme'] },
  { id: 'settings.personality', group: 'J', title: 'Set personality', example: 'SONIC SET PERSONALITY calm', re: /^sonic\s+set\s+personality\s+(.+)$/i, args: ['personality'] },
  { id: 'settings.model', group: 'J', title: 'Set model', example: 'SONIC SET MODEL gemini-2.0-flash', re: /^sonic\s+set\s+model\s+(.+)$/i, args: ['model'] },
  { id: 'api.status', group: 'J', title: 'API status', example: 'SONIC API STATUS', re: /^sonic\s+api\s+status$/i },
  { id: 'api.test', group: 'J', title: 'Test the API key', example: 'SONIC TEST API', re: /^sonic\s+test\s+api$/i },
  { id: 'permissions.open', group: 'J', title: 'Open permission center', example: 'SONIC PERMISSIONS', re: /^sonic\s+permissions$/i },

  // K — Reminders
  { id: 'reminder.create', group: 'K', title: 'Create a reminder', example: 'SONIC REMIND ME call mom AT 18:30', re: /^sonic\s+remind\s+me\s+(.+?)\s+at\s+(.+)$/i, args: ['text', 'when'] },
  { id: 'reminder.schedule', group: 'K', title: 'Create a schedule', example: 'SONIC CREATE SCHEDULE daily standup at 09:00', re: /^sonic\s+create\s+schedule\s+(.+)$/i, args: ['details'] },
  { id: 'reminder.show', group: 'K', title: 'Show reminders', example: 'SONIC SHOW REMINDERS', re: /^sonic\s+show\s+reminders$/i },
  { id: 'reminder.cancel', group: 'K', title: 'Cancel a reminder', example: 'SONIC CANCEL REMINDER rem_123', re: /^sonic\s+cancel\s+reminder\s+(.+)$/i, args: ['id'], needsConfirm: true },
];

export function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function parseCommand(input: string): ParsedCommand | null {
  const text = normalize(input);
  if (!text) return null;
  for (const rule of RULES) {
    const match = rule.re.exec(text);
    if (!match) continue;
    const args: Record<string, string> = {};
    (rule.args ?? []).forEach((name, index) => {
      args[name] = (match[index + 1] ?? '').trim();
    });
    return {
      id: rule.id,
      group: rule.group,
      title: rule.title,
      args,
      raw: text,
      source: 'command',
      needsConfirm: Boolean(rule.needsConfirm),
      permission: rule.permission,
    };
  }
  return null;
}

/** Natural-language fallbacks mapped onto the same command ids. */
const NATURAL: { id: string; group: CommandGroup; title: string; re: RegExp; args: string[] }[] = [
  { id: 'general.stop', group: 'A', title: 'Stop current activity', re: /^(?:stop|stop\s+it|be\s+quiet|quiet|shut\s+up)$/i, args: [] },
  { id: 'general.pause', group: 'A', title: 'Pause current activity', re: /^(?:pause|hold\s+on|wait)$/i, args: [] },
  { id: 'general.cancel', group: 'A', title: 'Cancel current activity', re: /^(?:cancel|never\s+mind|forget\s+it)$/i, args: [] },
  { id: 'voice.mute', group: 'B', title: 'Mute voice output', re: /^(?:mute|mute\s+yourself|silence)$/i, args: [] },
  { id: 'voice.stopListening', group: 'B', title: 'Stop listening', re: /^(?:stop\s+listening|stop\s+the\s+microphone)$/i, args: [] },
  { id: 'reminder.create', group: 'K', title: 'Create a reminder', re: /^(?:please\s+)?remind\s+me\s+(?:to\s+)?(.+?)\s+(?:at|by)\s+(.+)$/i, args: ['text', 'when'] },
  { id: 'memory.remember', group: 'C', title: 'Save a memory', re: /^(?:please\s+)?remember\s+(?:that\s+)?(.+)$/i, args: ['content'] },
  { id: 'web.search', group: 'E', title: 'Search the web', re: /^(?:search|google|look\s+up)\s+(?:for\s+)?(.+)$/i, args: ['query'] },
  { id: 'web.open', group: 'E', title: 'Open a website', re: /^(?:open|go\s+to|visit)\s+((?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/\S*)?)$/i, args: ['url'] },
  { id: 'task.create', group: 'G', title: 'Create a task', re: /^(?:create|make|start)\s+(?:a\s+)?task\s+(?:to\s+|for\s+)?(.+)$/i, args: ['description'] },
  { id: 'voice.listen', group: 'B', title: 'Start listening', re: /^(?:start\s+listening|listen\s+to\s+me)$/i, args: [] },
  { id: 'device.status', group: 'I', title: 'Device status', re: /^(?:what(?:'s|\s+is)\s+my\s+device\s+status|device\s+status)$/i, args: [] },
];

export function detectIntent(input: string): ParsedCommand | null {
  const text = normalize(input);
  if (!text) return null;
  for (const rule of NATURAL) {
    const match = rule.re.exec(text);
    if (!match) continue;
    const args: Record<string, string> = {};
    rule.args.forEach((name, index) => { args[name] = (match[index + 1] ?? '').trim(); });
    const meta = RULES.find((r) => r.id === rule.id);
    return {
      id: rule.id,
      group: rule.group,
      title: rule.title,
      args,
      raw: text,
      source: 'natural',
      needsConfirm: Boolean(meta?.needsConfirm),
      permission: meta?.permission,
    };
  }
  return null;
}

export function looksLikeCommand(text: string): boolean {
  return /^\s*sonic\b/i.test(text);
}

export function commandReference(): { group: CommandGroup; title: string; items: CommandRule[] }[] {
  return (Object.keys(GROUP_TITLES) as CommandGroup[]).map((group) => ({
    group,
    title: GROUP_TITLES[group],
    items: RULES.filter((rule) => rule.group === group),
  }));
}
