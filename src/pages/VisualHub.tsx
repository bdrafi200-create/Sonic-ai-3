import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Code2, Download, FileText, Image as ImageIcon, Loader2, Play, Sparkles, Upload, Wand2 } from 'lucide-react';
import type { AttachmentPayload } from '../types';
import { analyzeMedia, fileToPayload } from '../lib/ai/vision';
import { createGeminiProvider } from '../lib/ai/gemini';
import { getApiKey } from '../lib/security/vault';
import { useSettings } from '../store/useSettings';
import { useRuntime } from '../store/useRuntime';
import { formatBytes } from '../lib/format';
import { Badge, Button, Field, Panel, Tabs, Textarea } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

type TabId = 'analyze' | 'generate' | 'documents' | 'code';

const STARTER_CODE = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { margin: 0; display: grid; place-items: center; height: 100vh;
             background: #05080d; color: #36ddf2; font-family: system-ui, sans-serif; }
      .orb { width: 160px; height: 160px; border-radius: 50%;
             background: radial-gradient(circle at 35% 30%, #36ddf2, #9375ff 55%, transparent 72%);
             filter: blur(1px); animation: pulse 2.6s ease-in-out infinite; }
      @keyframes pulse { 50% { transform: scale(1.08); opacity: .85; } }
    </style>
  </head>
  <body>
    <div class="orb"></div>
  </body>
</html>`;

function DownloadButton({ href, filename }: { href: string; filename: string }) {
  return (
    <a
      href={href}
      download={filename}
      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-ink hover:bg-white/[0.11]"
    >
      <Download size={13} /> Download
    </a>
  );
}

export default function VisualHub() {
  const [params, setParams] = useSearchParams();
  const initial = (params.get('tab') as TabId | null) ?? 'analyze';
  const [tab, setTab] = useState<TabId>(['analyze', 'generate', 'documents', 'code'].includes(initial) ? initial : 'analyze');
  const settings = useSettings();
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);

  // Keep the tab in sync both ways, so deep links (?tab=generate) switch tabs
  // even when this page is already mounted.
  useEffect(() => {
    const fromUrl = params.get('tab') as TabId | null;
    if (fromUrl && fromUrl !== tab && ['analyze', 'generate', 'documents', 'code'].includes(fromUrl)) {
      setTab(fromUrl);
    }
  }, [params, tab]);

  useEffect(() => {
    const current = params.get('tab');
    if (current !== tab) {
      const next = new URLSearchParams(params);
      next.set('tab', tab);
      setParams(next, { replace: true });
    }
  }, [tab, params, setParams]);

  return (
    <div>
      <PageHeader
        title="Visual Hub"
        description="Local-first workspace. Vision, documents and generation call Gemini with your key; the code sandbox runs entirely in your browser."
        icon={<Sparkles size={18} />}
        actions={<Badge tone="aqua">4 tools</Badge>}
      />
      <div className="mb-3">
        <Tabs<TabId>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'analyze', label: 'Analyze image', icon: <ImageIcon size={13} /> },
            { id: 'generate', label: 'Generate', icon: <Wand2 size={13} /> },
            { id: 'documents', label: 'Documents', icon: <FileText size={13} /> },
            { id: 'code', label: 'Code studio', icon: <Code2 size={13} /> },
          ]}
        />
      </div>

      {tab === 'analyze' ? <AnalyzePanel model={settings.model} onDone={(text) => log('ai', `Image analysis (${text.length} chars)`)} /> : null}
      {tab === 'generate' ? <GeneratePanel onDone={() => notify('Image ready', 'Review and download it below.', 'success')} /> : null}
      {tab === 'documents' ? <DocumentsPanel model={settings.model} /> : null}
      {tab === 'code' ? <CodePanel /> : null}
    </div>
  );
}

function AnalyzePanel({ model, onDone }: { model: string; onDone: (text: string) => void }) {
  const [payload, setPayload] = useState<AttachmentPayload | null>(null);
  const [prompt, setPrompt] = useState('Describe this image in detail. Note any text, objects, layout and anything unusual.');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const notify = useRuntime((state) => state.notify);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Not an image', 'Choose a PNG, JPEG, WebP or GIF file.', 'warn');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      notify('Image too large', 'Keep images under 10 MB.', 'warn');
      return;
    }
    setPayload(await fileToPayload(file));
    setResult('');
    setError('');
  };

  const run = async () => {
    if (!payload) return;
    setBusy(true);
    setError('');
    setResult('');
    try {
      const text = await analyzeMedia(prompt, [payload], model);
      setResult(text);
      onDone(text);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <Panel className="p-4">
        <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Image input</h2>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => void pick(event.target.files?.[0])} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-aqua/25 bg-aqua/[0.03] px-4 py-8 text-center transition-colors hover:border-aqua/50"
        >
          {payload ? (
            <img
              src={`data:${payload.ref.mime};base64,${payload.base64}`}
              alt="Selected"
              className="max-h-48 rounded-lg object-contain"
            />
          ) : (
            <>
              <Upload size={22} className="text-aqua" />
              <span className="text-xs font-medium text-ink">Choose an image</span>
              <span className="text-[10px] text-mute">PNG, JPEG, WebP · up to 10 MB</span>
            </>
          )}
        </button>
        {payload ? <p className="mt-2 text-[10px] text-mute">{payload.ref.name} · {formatBytes(payload.ref.size)}</p> : null}
        <div className="mt-3">
          <Field label="Instruction">
            <Textarea rows={3} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          </Field>
        </div>
        <Button variant="primary" className="mt-3 w-full" onClick={() => void run()} disabled={!payload || busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {busy ? 'Analyzing…' : 'Analyze image'}
        </Button>
        {error ? <p className="mt-2 text-[11px] leading-relaxed text-coral">{error}</p> : null}
      </Panel>

      <Panel className="p-4">
        <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Analysis</h2>
        {result ? (
          <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink/90">{result}</div>
        ) : (
          <p className="py-10 text-center text-xs text-mute">
            {busy ? 'Reading the image…' : 'Attach an image and run an analysis. Requires your Gemini API key.'}
          </p>
        )}
      </Panel>
    </div>
  );
}

function GeneratePanel({ onDone }: { onDone: () => void }) {
  const [prompt, setPrompt] = useState('A holographic AI orb above a dark futuristic city, cyan and violet neon, cinematic lighting');
  const [image, setImage] = useState<{ url: string; note?: string; demo: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demoMode = useSettings((state) => state.demoMode);

  const run = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    setError('');
    try {
      if (demoMode) {
        const { demoImage } = await import('../lib/ai/demo');
        const result = await demoImage({ prompt });
        setImage({ url: `data:${result.mimeType};base64,${result.base64}`, note: result.note, demo: true });
        return;
      }
      const provider = createGeminiProvider(getApiKey);
      const result = await provider.image({ prompt });
      setImage({ url: `data:${result.mimeType};base64,${result.base64}`, demo: false });
      onDone();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Image generation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <Panel className="p-4">
        <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Prompt</h2>
        <Field label="What should it draw?" hint="Image output depends on your key having access to an image-capable model.">
          <Textarea rows={5} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
        </Field>
        <Button variant="primary" className="mt-3 w-full" onClick={() => void run()} disabled={busy || !prompt.trim()}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Wand2 size={14} />} {busy ? 'Generating…' : 'Generate image'}
        </Button>
        {error ? <p className="mt-2 text-[11px] leading-relaxed text-coral">{error}</p> : null}
        <p className="mt-3 text-[10px] leading-relaxed text-mute/70">
          Requests go directly from your browser to Google's API with your key. Nothing is stored on a server.
        </p>
      </Panel>

      <Panel className="flex min-h-[320px] flex-col items-center justify-center p-4">
        {image ? (
          <div className="flex w-full flex-col items-center gap-3">
            <img src={image.url} alt={prompt} className="max-h-[420px] rounded-xl border border-white/10 object-contain" />
            <div className="flex flex-wrap items-center justify-center gap-2">
              <DownloadButton href={image.url} filename="sonic-generated.png" />
              {image.demo ? <Badge tone="plasma">simulated placeholder</Badge> : <Badge tone="mint">generated</Badge>}
            </div>
            {image.note ? <p className="text-[10px] text-mute">{image.note}</p> : null}
          </div>
        ) : (
          <p className="max-w-xs text-center text-xs leading-relaxed text-mute">
            {busy ? 'Rendering…' : 'Generated images appear here with a download button.'}
          </p>
        )}
      </Panel>
    </div>
  );
}

function DocumentsPanel({ model }: { model: string }) {
  const [payload, setPayload] = useState<AttachmentPayload | null>(null);
  const [question, setQuestion] = useState('Summarize this document and list any action items.');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const notify = useRuntime((state) => state.notify);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 14 * 1024 * 1024) {
      notify('File too large', 'Keep documents under 14 MB.', 'warn');
      return;
    }
    try {
      setPayload(await fileToPayload(file));
      setResult('');
      setError('');
    } catch {
      notify('Could not read file', file.name, 'error');
    }
  };

  const run = async () => {
    if (!payload) return;
    setBusy(true);
    setError('');
    try {
      const text = await analyzeMedia(question, [payload], model);
      setResult(text);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Document analysis failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
      <Panel className="p-4">
        <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Document</h2>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.txt,.md,.csv,.json,.yaml,.yml,.log"
          className="hidden"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-aqua/25 bg-aqua/[0.03] px-4 py-8 text-center transition-colors hover:border-aqua/50"
        >
          <FileText size={22} className="text-aqua" />
          <span className="text-xs font-medium text-ink">{payload ? payload.ref.name : 'Choose a document'}</span>
          <span className="text-[10px] text-mute">PDF, TXT, MD, CSV, JSON · up to 14 MB</span>
        </button>
        {payload ? <p className="mt-2 text-[10px] text-mute">{formatBytes(payload.ref.size)} · PDFs are read by the model directly</p> : null}
        <div className="mt-3">
          <Field label="Question">
            <Textarea rows={3} value={question} onChange={(event) => setQuestion(event.target.value)} />
          </Field>
        </div>
        <Button variant="primary" className="mt-3 w-full" onClick={() => void run()} disabled={!payload || busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />} {busy ? 'Reading…' : 'Analyze document'}
        </Button>
        {error ? <p className="mt-2 text-[11px] leading-relaxed text-coral">{error}</p> : null}
      </Panel>
      <Panel className="p-4">
        <h2 className="mb-3 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Result</h2>
        {result ? (
          <div className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink/90">{result}</div>
        ) : (
          <p className="py-10 text-center text-xs text-mute">{busy ? 'Reading the document…' : 'The answer appears here.'}</p>
        )}
      </Panel>
    </div>
  );
}

function CodePanel() {
  const [code, setCode] = useState(STARTER_CODE);
  const [srcDoc, setSrcDoc] = useState(STARTER_CODE);
  const [running, setRunning] = useState(false);

  const run = () => {
    setRunning(true);
    setSrcDoc(code);
    window.setTimeout(() => setRunning(false), 400);
  };

  const dataUrl = `data:text/html;charset=utf-8,${encodeURIComponent(code)}`;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Panel className="flex flex-col p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">HTML / CSS / JS</h2>
          <Badge tone="mute">sandboxed</Badge>
        </div>
        <textarea
          value={code}
          onChange={(event) => setCode(event.target.value)}
          spellCheck={false}
          aria-label="Code editor"
          className="min-h-[360px] flex-1 resize-y rounded-xl border border-white/10 bg-[#050b12] p-3 font-mono text-[11px] leading-relaxed text-ink/90 focus:border-aqua/40 focus:outline-none"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="primary" onClick={run}>
            <Play size={13} /> {running ? 'Running…' : 'Run preview'}
          </Button>
          <DownloadButton href={dataUrl} filename="sonic-preview.html" />
          <Button variant="ghost" onClick={() => setCode(STARTER_CODE)}>
            Reset starter
          </Button>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-mute/70">
          Runs in an iframe with <code className="font-mono">sandbox="allow-scripts"</code>: no access to your key, storage or this app.
        </p>
      </Panel>

      <Panel className="flex flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-white/5 px-4 py-2.5">
          <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Preview</h2>
          <span className="text-[10px] text-mute/60">isolated frame</span>
        </div>
        <iframe
          title="Code preview"
          sandbox="allow-scripts"
          srcDoc={srcDoc}
          className="min-h-[420px] flex-1 bg-white"
        />
      </Panel>
    </div>
  );
}
