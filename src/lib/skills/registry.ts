import type { AppState } from '../store';
import type { MemoryCategory, PanelId } from '../types';
import { createMemory, searchMemories } from '../memory';
import { parseWhen } from '../reminders';
import { COUNTRIES, fetchNews, fetchWeather, geocode, localTime } from '../world';
import { openExternal } from '../util';

export type SkillCategory = 'system' | 'web' | 'memory' | 'file' | 'creative' | 'developer' | 'device' | 'pc' | 'android';

export interface SkillResult {
  ok: boolean;
  output: string;
  /** true only when the skill observed the real effect of the action */
  verified: boolean;
  error?: string;
}

export interface SkillContext {
  state: AppState;
  ai: (prompt: string, opts?: { system?: string; json?: boolean; images?: { mimeType: string; data: string }[] }) => Promise<string>;
  speak: (text: string) => void;
  openPanel: (panel: PanelId) => void;
  log: (kind: string, text: string, ok?: boolean) => void;
  saveMemory: (title: string, content: string, category?: MemoryCategory) => string;
  addReminder: (text: string, at: number, repeat: 'none' | 'daily' | 'weekly') => void;
  openUrl: (url: string) => boolean;
  clipboard: (text: string) => Promise<boolean>;
  share: (text: string) => Promise<boolean>;
  companion: (action: string, args?: Record<string, unknown>) => Promise<{ ok: boolean; output: string }>;
  confirm: (message: string) => Promise<boolean>;
}

export interface Skill {
  id: string;
  name: string;
  category: SkillCategory;
  description: string;
  input: string;
  output: string;
  permission: string;
  platforms: ('web' | 'android' | 'pc')[];
  sensitive?: boolean;
  run: (args: Record<string, unknown>, ctx: SkillContext) => Promise<SkillResult>;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const ok = (output: string, verified = true): SkillResult => ({ ok: true, output, verified });
const fail = (error: string): SkillResult => ({ ok: false, output: '', verified: false, error });

function normalizeUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (!url.hostname.includes('.')) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export const SKILLS: Skill[] = [
  {
    id: 'assistant.answer',
    name: 'Direct answer',
    category: 'system',
    description: 'Answer a question or draft text with the configured AI model.',
    input: '{ prompt: string }',
    output: 'text',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const prompt = str(args.prompt) || str(args.text);
      if (!prompt) return fail('No prompt was supplied.');
      const text = await ctx.ai(prompt);
      return text ? ok(text) : fail('The model returned no text.');
    },
  },
  {
    id: 'system.time',
    name: 'Local time',
    category: 'system',
    description: 'Current time, optionally for a country in the world directory.',
    input: '{ place?: string }',
    output: 'time string',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args) => {
      const place = str(args.place).toLowerCase();
      const country = COUNTRIES.find((c) => c.name.toLowerCase() === place || c.iso2.toLowerCase() === place || c.capital.toLowerCase() === place);
      if (country) return ok(`${country.capital}, ${country.name}: ${localTime(country.tz)} (${country.tz})`);
      return ok(`Local time: ${new Date().toLocaleTimeString()}`);
    },
  },
  {
    id: 'system.weather',
    name: 'Live weather',
    category: 'system',
    description: 'Current conditions from Open-Meteo (free, no key) for a place name.',
    input: '{ place: string }',
    output: 'weather summary',
    permission: 'network',
    platforms: ['web', 'android', 'pc'],
    run: async (args) => {
      const place = str(args.place) || 'Dhaka';
      const geo = await geocode(place);
      if (!geo) return fail(`No place matched "${place}".`);
      const w = await fetchWeather(geo.lat, geo.lon, geo.name);
      return ok(`${w.place}: ${w.temperature}°C, ${w.label}, humidity ${w.humidity}%, wind ${w.wind} km/h (observed ${w.observedAt}, source Open-Meteo)`);
    },
  },
  {
    id: 'system.news',
    name: 'Live headlines',
    category: 'web',
    description: 'Front-page technology headlines from the free Hacker News API.',
    input: '{ limit?: number }',
    output: 'headline list',
    permission: 'network',
    platforms: ['web', 'android', 'pc'],
    run: async (args) => {
      const items = await fetchNews(Number(args.limit ?? 5));
      if (!items.length) return fail('The news provider returned no items.');
      return ok(items.map((n, i) => `${i + 1}. ${n.title} — ${n.url}`).join('\n'));
    },
  },
  {
    id: 'web.search',
    name: 'Web search',
    category: 'web',
    description: 'Open a real web search in a new tab.',
    input: '{ query: string }',
    output: 'opened search URL',
    permission: 'open_external',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const query = str(args.query);
      if (!query) return fail('No search query was supplied.');
      const url = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
      const opened = ctx.openUrl(url);
      return opened
        ? ok(`Opened a web search for "${query}".`)
        : fail('The browser blocked the new tab. Allow pop-ups for this site.');
    },
  },
  {
    id: 'web.open',
    name: 'Open website',
    category: 'web',
    description: 'Open an authorised http(s) address in a new tab.',
    input: '{ url: string }',
    output: 'opened URL',
    permission: 'open_external',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const url = normalizeUrl(str(args.url));
      if (!url) return fail('That is not a valid http(s) address.');
      const opened = ctx.openUrl(url);
      return opened ? ok(`Opened ${url}.`) : fail('The browser blocked the new tab.');
    },
  },
  {
    id: 'memory.save',
    name: 'Save memory',
    category: 'memory',
    description: 'Store an approved fact in local memory.',
    input: '{ content: string, title?: string, category?: string }',
    output: 'memory id',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const content = str(args.content);
      if (!content) return fail('Nothing to remember.');
      const id = ctx.saveMemory(str(args.title) || content.slice(0, 60), content, (str(args.category) || 'note') as MemoryCategory);
      return { ok: true, output: `Saved to memory: ${content}`, verified: Boolean(id) };
    },
  },
  {
    id: 'memory.search',
    name: 'Search memory',
    category: 'memory',
    description: 'Search locally stored memories.',
    input: '{ query: string }',
    output: 'matching memories',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const query = str(args.query);
      const hits = searchMemories(ctx.state.memories, query).slice(0, 8);
      if (!hits.length) return { ok: true, output: `No memory matched "${query}".`, verified: true };
      return ok(hits.map((m) => `• [${m.category}] ${m.title}: ${m.content}`).join('\n'));
    },
  },
  {
    id: 'doc.summarize',
    name: 'Summarize document',
    category: 'file',
    description: 'Summarize extracted document text with the AI model.',
    input: '{ text: string, instruction?: string }',
    output: 'summary',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const text = str(args.text);
      if (!text.trim()) return fail('The document contained no extractable text.');
      const summary = await ctx.ai(
        `Summarize the following document${str(args.instruction) ? ` (${str(args.instruction)})` : ''}. Use short paragraphs and bullet points.\n\n${text.slice(0, 12000)}`,
      );
      return ok(summary);
    },
  },
  {
    id: 'image.analyze',
    name: 'Analyze image',
    category: 'creative',
    description: 'Describe or answer questions about an image using a vision model.',
    input: '{ data: base64, mimeType: string, question?: string }',
    output: 'analysis',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const data = str(args.data);
      const mimeType = str(args.mimeType, 'image/png');
      if (!data) return fail('No image data was supplied.');
      const text = await ctx.ai(str(args.question) || 'Describe this image in detail, then list anything notable.', {
        images: [{ mimeType, data }],
      });
      return ok(text);
    },
  },
  {
    id: 'code.write',
    name: 'Write code',
    category: 'developer',
    description: 'Generate or explain code with the AI model.',
    input: '{ prompt: string }',
    output: 'code or explanation',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const prompt = str(args.prompt);
      if (!prompt) return fail('No coding request was supplied.');
      const text = await ctx.ai(prompt, {
        system: 'You are a senior software engineer. Return correct, runnable code with brief notes. Use fenced code blocks.',
      });
      return ok(text);
    },
  },
  {
    id: 'clipboard.copy',
    name: 'Copy to clipboard',
    category: 'device',
    description: 'Write text to the system clipboard (requires a user gesture on some browsers).',
    input: '{ text: string }',
    output: 'confirmation',
    permission: 'clipboard',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const text = str(args.text);
      if (!text) return fail('Nothing to copy.');
      const copied = await ctx.clipboard(text);
      return copied ? ok('Copied to the clipboard.') : fail('The browser denied clipboard access.');
    },
  },
  {
    id: 'device.share',
    name: 'Share',
    category: 'device',
    description: 'Share text through the platform share sheet.',
    input: '{ text: string }',
    output: 'confirmation',
    permission: 'share',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const text = str(args.text);
      if (!text) return fail('Nothing to share.');
      const shared = await ctx.share(text);
      return shared ? ok('Shared.') : fail('Sharing is not available in this browser.');
    },
  },
  {
    id: 'reminder.create',
    name: 'Create reminder',
    category: 'device',
    description: 'Schedule a one-time, daily or weekly reminder.',
    input: '{ text: string, when: string, repeat?: string }',
    output: 'scheduled reminder',
    permission: 'notifications',
    platforms: ['web', 'android', 'pc'],
    run: async (args, ctx) => {
      const text = str(args.text);
      const when = parseWhen(str(args.when));
      if (!text) return fail('No reminder text was supplied.');
      if (!when) return fail(`I could not read the time "${str(args.when)}". Try "18:30", "5pm", "in 20 minutes" or "tomorrow 9am".`);
      const repeat = (['daily', 'weekly'].includes(str(args.repeat)) ? str(args.repeat) : 'none') as 'none' | 'daily' | 'weekly';
      ctx.addReminder(text, when, repeat);
      return ok(`Reminder set for ${new Date(when).toLocaleString()}: ${text}`);
    },
  },
  {
    id: 'device.status',
    name: 'Device status',
    category: 'system',
    description: 'Report platform, memory, storage and permission facts observed in this browser.',
    input: '{}',
    output: 'status summary',
    permission: 'none',
    platforms: ['web', 'android', 'pc'],
    run: async (_args, ctx) => {
      const nav = navigator as Navigator & { deviceMemory?: number };
      const mem = nav.deviceMemory ? `${nav.deviceMemory} GB device memory` : 'device memory unavailable';
      const storage = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
      const used = storage?.usage ? `${(storage.usage / 1048576).toFixed(1)} MB used` : 'storage estimate unavailable';
      return ok([
        `Platform: ${navigator.platform || 'unknown'}`,
        `Cores: ${navigator.hardwareConcurrency ?? 'unknown'} · ${mem}`,
        `Screen: ${window.screen.width}×${window.screen.height}`,
        `Online: ${navigator.onLine ? 'yes' : 'no'}`,
        `Local storage: ${used}`,
        `Memories: ${ctx.state.memories.length} · Tasks: ${ctx.state.tasks.length}`,
      ].join('\n'));
    },
  },
  {
    id: 'pc.command',
    name: 'Desktop companion command',
    category: 'pc',
    description: 'Send an allow-listed action to the paired desktop companion.',
    input: '{ action: string, args?: object }',
    output: 'companion response',
    permission: 'pc_companion',
    platforms: ['pc'],
    sensitive: true,
    run: async (args, ctx) => {
      const action = str(args.action);
      if (!action) return fail('No companion action was supplied.');
      const result = await ctx.companion(action, (args.args as Record<string, unknown>) ?? {});
      return result.ok ? ok(result.output) : fail(result.output);
    },
  },
  {
    id: 'android.launch',
    name: 'Launch Android app',
    category: 'android',
    description: 'Launch an installed app through the native Android build (not available in the browser).',
    input: '{ package: string }',
    output: 'launch confirmation',
    permission: 'android_app_launch',
    platforms: ['android'],
    run: async () => fail('Launching apps needs the native Android build with the QUERY_ALL_PACKAGES/launch intent path. The browser build cannot start other apps.'),
  },
  {
    id: 'android.settings',
    name: 'Open Android settings',
    category: 'android',
    description: 'Open a system settings screen through the native Android build.',
    input: '{ screen: string }',
    output: 'confirmation',
    permission: 'android_intents',
    platforms: ['android'],
    run: async () => fail('System settings screens are only reachable from the native Android build (see android/ in the repository).'),
  },
  {
    id: 'android.screenshot',
    name: 'Android screenshot',
    category: 'android',
    description: 'Capture the screen on Android using MediaProjection consent.',
    input: '{}',
    output: 'image',
    permission: 'screen_capture',
    platforms: ['android'],
    sensitive: true,
    run: async () => fail('Screen capture on Android requires MediaProjection consent in the native build. In the browser use Visual Hub → Capture screen.'),
  },
];

export function skillById(id: string): Skill | undefined {
  return SKILLS.find((s) => s.id === id);
}

export function skillCatalog(): string {
  return SKILLS
    .filter((s) => s.platforms.includes('web') && s.category !== 'android')
    .map((s) => `- ${s.id}: ${s.description} input=${s.input}`)
    .join('\n');
}

export { normalizeUrl };
