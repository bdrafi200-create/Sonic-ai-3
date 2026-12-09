import type { AttachmentPayload, MemoryRecord } from '../../types';
import type { SettingsState } from '../../store/useSettings';
import { getApiKey } from '../security/vault';
import { createGeminiProvider } from './gemini';
import { demoChat } from './demo';
import { AIError, type ChatResult, type ChatTurn, type Part } from './provider';
import { rateLimitStatus, recordUsage } from './usage';

export const MODELS = [
  { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', note: 'Best default · fast · free tier' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite', note: 'Lightest · highest free limits' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', note: 'Deepest reasoning · small free tier' },
  { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', note: 'Previous generation · stable' },
];

export const PERSONAS: { id: SettingsState['persona']; label: string; prompt: string }[] = [
  {
    id: 'sonic',
    label: 'SONIC (default)',
    prompt:
      'You are SONIC, a calm, precise holographic assistant. Warm but efficient. You explain what you are doing in one short line before longer answers.',
  },
  {
    id: 'mentor',
    label: 'Mentor',
    prompt: 'You are a patient teacher. Explain ideas step by step with small examples and check understanding.',
  },
  {
    id: 'engineer',
    label: 'Engineer',
    prompt: 'You are a senior software engineer. Prefer concrete code, trade-offs, and exact commands over prose.',
  },
  {
    id: 'concise',
    label: 'Concise',
    prompt: 'Answer in as few words as possible while remaining correct. No filler.',
  },
  {
    id: 'custom',
    label: 'Custom',
    prompt: '',
  },
];

export function detectLanguage(text: string): 'bn' | 'en' | 'mixed' {
  const bengali = (text.match(/[\u0980-\u09FF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (bengali > 0 && latin > 0) return bengali > latin * 0.6 ? 'mixed' : 'mixed';
  if (bengali > 0) return 'bn';
  return 'en';
}

function personaPrompt(settings: SettingsState): string {
  if (settings.persona === 'custom') return settings.customPersona.trim() || PERSONAS[0].prompt;
  return PERSONAS.find((persona) => persona.id === settings.persona)?.prompt ?? PERSONAS[0].prompt;
}

export function buildSystemPrompt(settings: SettingsState, memories: MemoryRecord[], skillsSummary: string): string {
  const languageRule =
    settings.language === 'bn'
      ? 'Always answer in Bengali (বাংলা).'
      : settings.language === 'en'
        ? 'Always answer in English.'
        : 'Answer in the language the user writes in. Bengali, English and mixed Bengali-English (Banglish) are all supported; mirror the user.';

  const memoryBlock =
    settings.memoryEnabled && memories.length
      ? memories
          .slice(0, 8)
          .map((memory) => `- [${memory.kind}] ${memory.text}`)
          .join('\n')
      : '(none saved for this conversation)';

  return [
    'You are SONIC AI ULTIMATE, a personal AI assistant running inside the user\'s own browser.',
    personaPrompt(settings),
    languageRule,
    '',
    'Ground rules:',
    '1. Never claim an action happened unless a tool result in this conversation confirms it.',
    '2. If you cannot do something in a browser (launching apps, controlling the OS, background listening), say so plainly and offer what is possible.',
    '3. Do not invent links, quotes, prices or APIs. Say when information may be outdated.',
    '4. Keep formatting light: short paragraphs, lists only when they help.',
    '5. Ask a single clarifying question only when the request is genuinely ambiguous.',
    '',
    'Long-term memory (provided by the user, may be empty):',
    memoryBlock,
    '',
    'Local tools the app can actually run (only these):',
    skillsSummary || '(none available)',
  ].join('\n');
}

function attachmentParts(attachments: AttachmentPayload[]): Part[] {
  const parts: Part[] = [];
  for (const attachment of attachments) {
    if (attachment.ref.kind === 'image' && attachment.base64) {
      parts.push({ inlineData: { mimeType: attachment.ref.mime, data: attachment.base64 } });
    } else if (attachment.ref.kind === 'document' && attachment.base64) {
      parts.push({ inlineData: { mimeType: attachment.ref.mime, data: attachment.base64 } });
    } else if (attachment.text) {
      parts.push({ text: `File "${attachment.ref.name}":\n${attachment.text.slice(0, 60_000)}` });
    }
  }
  return parts;
}

export interface RunChatInput {
  history: ChatTurn[];
  text: string;
  attachments?: AttachmentPayload[];
  settings: SettingsState;
  memories: MemoryRecord[];
  skillsSummary: string;
  signal?: AbortSignal;
  onDelta?: (delta: string) => void;
}

export async function runChat(input: RunChatInput): Promise<ChatResult> {
  const { settings } = input;
  const extraParts = attachmentParts(input.attachments ?? []);
  const userParts: Part[] = [{ text: input.text || 'Describe the attached file.' }, ...extraParts];

  if (settings.demoMode) {
    const result = demoChat({ history: [...input.history, { role: 'user', text: input.text }] });
    recordUsage('demo', result.text.length, true);
    input.onDelta?.(result.text);
    return result;
  }

  const key = await getApiKey();
  if (!key) {
    throw new AIError(
      'no-key',
      'No Gemini API key yet. Add your own key in Settings → AI provider, or turn on Demo mode to explore the interface.',
    );
  }

  const pacing = rateLimitStatus(settings.requestsPerMinute);
  if (!pacing.ok) {
    throw new AIError(
      'rate',
      `Local pacing limit reached (${settings.requestsPerMinute}/min). Try again in ${Math.ceil(pacing.waitMs / 1000)}s.`,
    );
  }

  const provider = createGeminiProvider(async () => key);
  const result = await provider.chat({
    model: settings.model,
    history: [...input.history, { role: 'user', text: input.text, parts: userParts }],
    system: buildSystemPrompt(settings, input.memories, input.skillsSummary),
    temperature: settings.temperature,
    maxTokens: settings.maxOutputTokens,
    signal: input.signal,
    onDelta: input.onDelta,
  });

  recordUsage(result.model, result.text.length, false);
  return result;
}

export interface SkillPromptEntry {
  id: string;
  name: string;
  description: string;
  sensitive: boolean;
}

export interface PlanDraft {
  steps: { title: string; skillId: string | null; input: string; sensitive: boolean }[];
  source: 'ai' | 'offline';
}

function offlinePlan(goal: string, catalog: SkillPromptEntry[]): PlanDraft {
  const lower = goal.toLowerCase();
  const has = (id: string) => catalog.some((skill) => skill.id === id);
  const steps: PlanDraft['steps'] = [];

  if (/(search|খুঁজ|look up)/.test(lower) && has('web.search')) {
    steps.push({ title: 'Open a web search for the request', skillId: 'web.search', input: goal, sensitive: false });
  } else if (/(open|খোল|visit)/.test(lower) && has('web.open')) {
    const url = goal.match(/https?:\/\/\S+/)?.[0] ?? '';
    steps.push({ title: 'Open the referenced page', skillId: 'web.open', input: url, sensitive: true });
  }

  if (/(time|date|সময়|তারিখ)/.test(lower) && has('time.now')) {
    steps.push({ title: 'Read the current date and time', skillId: 'time.now', input: 'local', sensitive: false });
  }
  if (/[\d)]\s*[+\-*/x×÷]\s*[\d(]/.test(lower) && has('calculator')) {
    steps.push({ title: 'Evaluate the arithmetic', skillId: 'calculator', input: goal, sensitive: false });
  }
  if (/(remember|মনে রাখ|note)/.test(lower) && has('memory.remember')) {
    steps.push({ title: 'Save this to memory', skillId: 'memory.remember', input: goal, sensitive: false });
  }

  if (steps.length === 0) {
    steps.push({
      title: 'This goal needs reasoning from the AI model',
      skillId: null,
      input: goal,
      sensitive: false,
    });
  }
  return { steps, source: 'offline' };
}

function parsePlan(text: string, catalog: SkillPromptEntry[]): PlanDraft | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1)) as {
      steps?: { title?: string; skillId?: string | null; input?: string }[];
    };
    if (!Array.isArray(parsed.steps) || parsed.steps.length === 0) return null;
    const allowed = new Set(catalog.map((skill) => skill.id));
    const steps = parsed.steps.slice(0, 8).map((step) => {
      const skillId = step.skillId && allowed.has(step.skillId) ? step.skillId : null;
      const entry = catalog.find((skill) => skill.id === skillId);
      return {
        title: (step.title ?? 'Step').slice(0, 140),
        skillId,
        input: (step.input ?? '').slice(0, 2000),
        sensitive: Boolean(entry?.sensitive),
      };
    });
    return { steps, source: 'ai' };
  } catch {
    return null;
  }
}

export async function planGoal(
  goal: string,
  settings: SettingsState,
  catalog: SkillPromptEntry[],
): Promise<PlanDraft> {
  const key = settings.demoMode ? null : await getApiKey();
  if (!key) return offlinePlan(goal, catalog);

  const catalogText = catalog
    .map((skill) => `- ${skill.id}: ${skill.name} — ${skill.description}${skill.sensitive ? ' [needs user approval]' : ''}`)
    .join('\n');

  const provider = createGeminiProvider(async () => key);
  try {
    const result = await provider.chat({
      model: settings.model,
      history: [
        {
          role: 'user',
          text: [
            'Turn this goal into a short execution plan using only the tools listed.',
            `Goal: ${goal}`,
            '',
            'Tools:',
            catalogText,
            '',
            'Reply with JSON only: {"steps":[{"title":"...","skillId":"tool.id or null","input":"..."}]}',
            'Rules: 1-6 steps. Use skillId null only when a step truly needs reasoning with no tool. Never invent tool ids.',
          ].join('\n'),
        },
      ],
      system: 'You are a planner. Output strict JSON, no markdown fences.',
      temperature: 0.2,
      maxTokens: 900,
      json: true,
    });
    recordUsage(result.model, result.text.length, false);
    return parsePlan(result.text, catalog) ?? offlinePlan(goal, catalog);
  } catch {
    return offlinePlan(goal, catalog);
  }
}

export function titleFromText(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New conversation';
  return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
}
