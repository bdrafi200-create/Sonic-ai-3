import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { downloadText } from '../../lib/util';
import { Badge, Button, Field, Icon, Input, Textarea } from '../ui';

const SAMPLE_HTML = `<main class="card">
  <h1>Hello from SONIC AI</h1>
  <p>Edit the HTML, CSS and JS, then press Run.</p>
  <button id="go">Click me</button>
  <p id="out"></p>
</main>`;

const SAMPLE_CSS = `body{margin:0;min-height:100vh;display:grid;place-items:center;background:#04070f;color:#e2e8f0;font-family:system-ui}
.card{padding:28px;border-radius:16px;border:1px solid rgba(34,211,238,.25);background:rgba(255,255,255,.03);text-align:center}
h1{font-size:20px;margin:0 0 8px;color:#67e8f9}
button{margin-top:12px;padding:8px 14px;border-radius:10px;border:1px solid rgba(34,211,238,.4);background:rgba(34,211,238,.15);color:#a5f3fc;cursor:pointer}`;

const SAMPLE_JS = `document.getElementById('go').addEventListener('click', () => {
  document.getElementById('out').textContent = 'It works — ' + new Date().toLocaleTimeString();
});`;

type Pane = 'html' | 'css' | 'js';

export default function DevStudioPanel() {
  const { state } = useApp();
  const { runAI, toast } = useSonic();
  const [html, setHtml] = useState(SAMPLE_HTML);
  const [css, setCss] = useState(SAMPLE_CSS);
  const [js, setJs] = useState(SAMPLE_JS);
  const [pane, setPane] = useState<Pane>('html');
  const [doc, setDoc] = useState('');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    const draft = localStorage.getItem('sonic.v1.devCode');
    if (draft) {
      if (/<html/i.test(draft)) {
        setHtml(draft);
        setCss('');
        setJs('');
      } else {
        setHtml(draft);
      }
    }
    setDoc(buildDoc(draft && /<html/i.test(draft) ? draft : SAMPLE_HTML, draft && /<html/i.test(draft) ? '' : SAMPLE_CSS, draft && /<html/i.test(draft) ? '' : SAMPLE_JS));
  }, []);

  function buildDoc(h: string, c: string, j: string) {
    if (/<html[\s>]/i.test(h)) return h;
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${c}</style></head><body>${h}<script>${j}<\/script></body></html>`;
  }

  const run = () => setDoc(buildDoc(html, css, js));

  const generate = async () => {
    if (!prompt.trim()) return;
    setBusy(true);
    try {
      const code = await runAI(
        `Write a complete self-contained HTML page with inline CSS and JS for: ${prompt}. Return only the HTML document.`,
        { system: 'Return one HTML document, no markdown fences, no commentary.' },
      );
      const clean = code.replace(/^\s*```(?:html)?/i, '').replace(/```\s*$/i, '').trim();
      if (/<html[\s>]/i.test(clean)) { setHtml(clean); setCss(''); setJs(''); setDoc(clean); }
      else { setHtml(clean); setDoc(buildDoc(clean, css, js)); }
      toast('Draft generated', 'ok');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Generation failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportHtml = () => downloadText(`sonic-page-${Date.now()}.html`, buildDoc(html, css, js), 'text/html;charset=utf-8');

  const editors: Record<Pane, { value: string; set: (v: string) => void; label: string }> = useMemo(() => ({
    html: { value: html, set: setHtml, label: 'HTML' },
    css: { value: css, set: setCss, label: 'CSS' },
    js: { value: js, set: setJs, label: 'JavaScript' },
  }), [html, css, js]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[200px] flex-1">
          <Field label="Ask SONIC to build something">
            <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="A pricing page for a bakery with three plans" onKeyDown={(e) => { if (e.key === 'Enter') void generate(); }} />
          </Field>
        </div>
        <Button variant="primary" size="sm" onClick={() => void generate()} disabled={busy || !prompt.trim() || !state.keys.length}>
          <Icon name="sparkles" className="h-3.5 w-3.5" />{busy ? 'Generating…' : 'Generate'}
        </Button>
        <Button size="sm" variant="subtle" onClick={run}><Icon name="play" className="h-3.5 w-3.5" />Run</Button>
        <Button size="sm" variant="subtle" onClick={exportHtml}><Icon name="download" className="h-3.5 w-3.5" />Export</Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="glass-soft flex min-h-[420px] flex-col overflow-hidden">
          <div className="flex items-center gap-1 border-b border-white/[0.07] p-1.5">
            {(Object.keys(editors) as Pane[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setPane(key)}
                className={`rounded-md px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider transition ${pane === key ? 'bg-cyan-400/15 text-cyan-200' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {editors[key].label}
              </button>
            ))}
            <span className="ml-auto pr-1 text-[10px] text-slate-600">local draft</span>
          </div>
          <Textarea
            value={editors[pane].value}
            onChange={(e) => editors[pane].set(e.target.value)}
            spellCheck={false}
            className="min-h-[380px] flex-1 rounded-none border-0 bg-black/40 font-mono text-[11.5px] leading-relaxed focus:ring-0"
          />
        </div>

        <div className="glass-soft flex min-h-[420px] flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2">
            <p className="label">Sandboxed preview</p>
            <Badge tone="warn">sandbox: no same-origin</Badge>
          </div>
          <iframe
            title="Sandboxed preview"
            srcDoc={doc}
            sandbox="allow-scripts allow-forms allow-modals"
            className="min-h-[380px] flex-1 bg-white"
          />
        </div>
      </div>
      <p className="text-[11px] text-slate-500">
        The preview runs in an iframe with scripts enabled but without same-origin access, so page code cannot read this app’s storage or session. Untrusted generated code is never executed with app privileges.
      </p>
    </div>
  );
}
