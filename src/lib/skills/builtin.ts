import type { SkillDefinition, SkillResult } from './types';
import { listMemories, retrieveRelevant, saveMemory } from '../memory/memoryStore';
import { speak } from '../voice/speech';
import { analyzeMedia } from '../ai/vision';
import { getApiKey } from '../security/vault';

function fail(summary: string): SkillResult {
  return { ok: false, summary, verified: false };
}

function ok(summary: string, detail?: string, data?: unknown): SkillResult {
  return { ok: true, summary, detail, verified: true, data };
}

/** Evaluate + - * / and parentheses without eval. */
function safeEvaluate(expression: string): number | null {
  const cleaned = expression.replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/[^\d+\-*/().\s]/g, '');
  if (!cleaned.trim()) return null;
  const tokens = cleaned.match(/\d+\.?\d*|[+\-*/()]/g);
  if (!tokens) return null;
  let index = 0;

  const peek = () => tokens[index];
  const consume = () => tokens[index++];

  const parsePrimary = (): number | null => {
    const token = peek();
    if (token === undefined) return null;
    if (token === '(') {
      consume();
      const value = parseExpression();
      if (peek() === ')') consume();
      return value;
    }
    if (token === '-') {
      consume();
      const value = parsePrimary();
      return value === null ? null : -value;
    }
    const value = Number(token);
    if (Number.isNaN(value)) return null;
    consume();
    return value;
  };

  const parseTerm = (): number | null => {
    let value = parsePrimary();
    if (value === null) return null;
    while (peek() === '*' || peek() === '/') {
      const operator = consume();
      const right = parsePrimary();
      if (right === null) return null;
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };

  const parseExpression = (): number | null => {
    let value = parseTerm();
    if (value === null) return null;
    while (peek() === '+' || peek() === '-') {
      const operator = consume();
      const right = parseTerm();
      if (right === null) return null;
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const result = parseExpression();
  if (index !== tokens.length) return null;
  return result === null || !Number.isFinite(result) ? null : result;
}

function firstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s)]+/i);
  return match ? match[0] : null;
}

async function runSandboxed(code: string): Promise<{ ok: boolean; value?: string; error?: string }> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.opacity = '0';
    iframe.style.pointerEvents = 'none';
    const token = `run_${Date.now().toString(36)}`;
    const source = JSON.stringify(code).replace(/</g, '\\u003c');

    const html = `<!doctype html><meta charset="utf-8"><script>
      const send = (payload) => parent.postMessage(Object.assign({ __sonicRun: ${JSON.stringify(token)} }, payload), '*');
      try {
        const fn = new Function(${source});
        Promise.resolve(fn()).then((value) => {
          let out;
          try { out = typeof value === 'string' ? value : JSON.stringify(value); } catch { out = String(value); }
          send({ ok: true, value: out });
        }).catch((error) => send({ ok: false, error: String(error && error.message || error) }));
      } catch (error) {
        send({ ok: false, error: String(error && error.message || error) });
      }
    <\/script>`;

    const timeout = window.setTimeout(() => {
      cleanup();
      resolve({ ok: false, error: 'Execution timed out after 3s.' });
    }, 3000);

    const onMessage = (event: MessageEvent) => {
      const data = event.data as { __sonicRun?: string; ok?: boolean; value?: string; error?: string };
      if (!data || data.__sonicRun !== token) return;
      cleanup();
      resolve({ ok: Boolean(data.ok), value: data.value, error: data.error });
    };

    function cleanup() {
      window.clearTimeout(timeout);
      window.removeEventListener('message', onMessage);
      iframe.remove();
    }

    window.addEventListener('message', onMessage);
    iframe.srcdoc = html;
    document.body.appendChild(iframe);
  });
}

export const builtinSkills: SkillDefinition[] = [
  {
    id: 'time.now',
    name: 'Clock',
    category: 'system',
    description: 'Read the current local date and time, plus UTC.',
    permissions: [],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true }),
    run: async () => {
      const now = new Date();
      const local = now.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'medium' });
      const utc = now.toISOString();
      return ok(local, `UTC ${utc}`, { local, utc, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    },
  },
  {
    id: 'calculator',
    name: 'Calculator',
    category: 'productivity',
    description: 'Evaluate an arithmetic expression locally (+ - * / parentheses).',
    permissions: [],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true }),
    run: async (input) => {
      const value = safeEvaluate(input);
      if (value === null) return fail('I could not parse that as arithmetic. Use numbers with + - * / and parentheses.');
      return ok(`${value}`, `${input.trim()} = ${value}`, { value });
    },
  },
  {
    id: 'memory.remember',
    name: 'Save memory',
    category: 'memory',
    description: 'Store a fact, preference or project note in local memory.',
    permissions: [],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true }),
    run: async (input) => {
      const text = input.replace(/^(remember|মনে রাখো|মনে রাখ)[:\s]*/i, '').trim();
      if (!text) return fail('Nothing to remember — the note was empty.');
      const memory = await saveMemory({ text, kind: 'fact', source: 'skill' });
      return ok(`Saved to memory: “${text}”`, undefined, memory);
    },
  },
  {
    id: 'memory.search',
    name: 'Search memory',
    category: 'memory',
    description: 'Search saved memories by keyword and return the closest matches.',
    permissions: [],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true }),
    run: async (input) => {
      const all = await listMemories();
      const matches = retrieveRelevant(all, input, 5);
      if (matches.length === 0) return { ok: true, summary: 'No saved memory matched that query.', verified: true };
      return ok(
        matches.map((memory) => `• ${memory.text}`).join('\n'),
        `Searched ${all.length} memories`,
        matches,
      );
    },
  },
  {
    id: 'web.search',
    name: 'Web search (opens browser)',
    category: 'web',
    description: 'Open a web search in a new browser tab. It does not read the results back.',
    permissions: ['navigation'],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: typeof window !== 'undefined' }),
    run: async (input, ctx) => {
      const query = input.trim();
      if (!query) return fail('No search query provided.');
      const url = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
      ctx.openUrl(url);
      return ok(`Opened a web search for “${query}”. Reading the results is up to you in that tab.`, url, { url });
    },
  },
  {
    id: 'web.open',
    name: 'Open URL',
    category: 'web',
    description: 'Open a specific http(s) URL in a new tab after confirmation.',
    permissions: ['navigation'],
    sensitive: true,
    agentInvocable: true,
    availability: () => ({ ok: typeof window !== 'undefined' }),
    run: async (input, ctx) => {
      const url = firstUrl(input);
      if (!url) return fail('I need a full http(s) URL to open.');
      const approved = await ctx.confirm(`Open this page in a new tab?\n${url}`);
      if (!approved) return { ok: false, summary: 'Opening the page was declined.', verified: true };
      ctx.openUrl(url);
      return ok(`Opened ${url}`, undefined, { url });
    },
  },
  {
    id: 'clipboard.write',
    name: 'Copy to clipboard',
    category: 'device',
    description: 'Write text to the system clipboard (needs clipboard permission).',
    permissions: ['clipboard'],
    sensitive: false,
    agentInvocable: true,
    availability: () =>
      typeof navigator !== 'undefined' && navigator.clipboard
        ? { ok: true }
        : { ok: false, reason: 'Clipboard API unavailable in this browser.' },
    run: async (input) => {
      await navigator.clipboard.writeText(input);
      const readBack = await navigator.clipboard.readText().catch(() => null);
      return {
        ok: true,
        summary: 'Copied to the clipboard.',
        detail: readBack === input ? 'Verified by reading it back.' : 'Clipboard write completed.',
        verified: readBack === null ? true : readBack === input,
      };
    },
  },
  {
    id: 'clipboard.read',
    name: 'Read clipboard',
    category: 'device',
    description: 'Read the current clipboard text (asks the browser for permission).',
    permissions: ['clipboard'],
    sensitive: true,
    agentInvocable: true,
    availability: () =>
      typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.readText)
        ? { ok: true }
        : { ok: false, reason: 'Clipboard reading is not available in this browser.' },
    run: async (_input, ctx) => {
      const approved = await ctx.confirm('Read the current clipboard content?');
      if (!approved) return { ok: false, summary: 'Reading the clipboard was declined.', verified: true };
      const text = await navigator.clipboard.readText();
      return { ok: true, summary: text ? `Clipboard: ${text.slice(0, 500)}` : 'The clipboard is empty.', verified: true, data: { text } };
    },
  },
  {
    id: 'notify',
    name: 'Notification',
    category: 'system',
    description: 'Post an in-app notification (and a system one when permitted).',
    permissions: ['notifications'],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true }),
    run: async (input, ctx) => {
      ctx.notify('SONIC AI', input.slice(0, 180), 'info');
      return ok('Notification posted.');
    },
  },
  {
    id: 'device.info',
    name: 'Device report',
    category: 'device',
    description: 'Report platform, browser and available device capabilities.',
    permissions: [],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true }),
    run: async () => {
      const nav = navigator as Navigator & { deviceMemory?: number; hardwareConcurrency?: number };
      const data = {
        platform: nav.platform,
        userAgent: nav.userAgent,
        language: nav.language,
        cores: nav.hardwareConcurrency ?? null,
        deviceMemoryGB: nav.deviceMemory ?? null,
        online: nav.onLine,
        speechRecognition: Boolean((window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition),
      };
      return ok(`${data.platform} · ${data.cores ?? '?'} cores · ${data.online ? 'online' : 'offline'}`, undefined, data);
    },
  },
  {
    id: 'code.run',
    name: 'Run JavaScript',
    category: 'code',
    description: 'Run a JavaScript snippet in a sandboxed iframe and return its result.',
    permissions: ['code-execution'],
    sensitive: true,
    agentInvocable: true,
    availability: () => ({ ok: typeof document !== 'undefined' }),
    run: async (input, ctx) => {
      const approved = await ctx.confirm('Run this code in a sandboxed frame? It cannot access your files, key or page data.');
      if (!approved) return { ok: false, summary: 'Code execution was declined.', verified: true };
      const result = await runSandboxed(input);
      if (!result.ok) return fail(result.error ?? 'The snippet failed.');
      return ok(`Result: ${result.value}`, undefined, result);
    },
  },
  {
    id: 'speak',
    name: 'Speak',
    category: 'system',
    description: 'Read text aloud with the browser speech synthesiser.',
    permissions: [],
    sensitive: false,
    agentInvocable: true,
    availability: () => ('speechSynthesis' in window ? { ok: true } : { ok: false, reason: 'No speech synthesis.' }),
    run: async (input) =>
      new Promise<SkillResult>((resolve) => {
        speak(input.slice(0, 600), {
          lang: /[\u0980-\u09FF]/.test(input) ? 'bn-BD' : 'en-US',
          rate: 1,
          pitch: 1,
          onEnd: () => resolve(ok('Finished speaking.')),
          onError: (message) => resolve(fail(message)),
        });
      }),
  },
  {
    id: 'ai.summarize',
    name: 'Summarize text',
    category: 'document',
    description: 'Summarize provided text using the configured Gemini model.',
    permissions: ['network'],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true, reason: 'Needs your Gemini API key.' }),
    run: async (input) => {
      const key = await getApiKey();
      if (!key) return fail('No API key configured, so summarization is unavailable.');
      const summary = await analyzeMedia(
        'Summarize the following text in the same language, in at most 6 bullet points. Be faithful; do not add facts.',
        [{ ref: { id: 'inline', name: 'input.txt', mime: 'text/plain', kind: 'text', size: input.length }, text: input }],
      );
      return ok(summary, 'Generated by Gemini', { summary });
    },
  },
  {
    id: 'ai.translate',
    name: 'Translate',
    category: 'document',
    description: 'Translate text between Bengali and English using Gemini.',
    permissions: ['network'],
    sensitive: false,
    agentInvocable: true,
    availability: () => ({ ok: true, reason: 'Needs your Gemini API key.' }),
    run: async (input) => {
      const key = await getApiKey();
      if (!key) return fail('No API key configured, so translation is unavailable.');
      const target = /[\u0980-\u09FF]/.test(input) ? 'English' : 'Bengali';
      const translated = await analyzeMedia(
        `Translate the following text into ${target}. Output only the translation.`,
        [{ ref: { id: 'inline', name: 'input.txt', mime: 'text/plain', kind: 'text', size: input.length }, text: input }],
      );
      return ok(translated, `Translated to ${target} by Gemini`, { translated });
    },
  },
  {
    id: 'image.analyze',
    name: 'Analyze image',
    category: 'vision',
    description: 'Describe or answer questions about an attached image (Gemini vision).',
    permissions: ['files', 'network'],
    sensitive: false,
    agentInvocable: false,
    availability: () => ({ ok: true, reason: 'Needs your Gemini API key and an attached image.' }),
    run: async (input) => fail(`Open the Visual Hub and attach an image to use this skill. (${input.slice(0, 40)})`),
  },
  {
    id: 'image.generate',
    name: 'Generate image',
    category: 'vision',
    description: 'Generate an image from a prompt with an image-capable Gemini model.',
    permissions: ['network'],
    sensitive: false,
    agentInvocable: false,
    availability: () => ({ ok: true, reason: 'Needs your Gemini API key.' }),
    run: async () => fail('Image generation runs from the Visual Hub so the result can be reviewed and saved.'),
  },
];
