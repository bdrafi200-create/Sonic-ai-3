import { useRef, useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { extractDocument, isSupportedDocument, type ExtractedDocument } from '../../lib/documents';
import { downloadText, prettyBytes } from '../../lib/util';
import { Badge, Button, Empty, Field, Icon, Input, Textarea } from '../ui';

interface DocEntry extends ExtractedDocument { id: string; size: number }

export default function DocsPanel() {
  const { state } = useApp();
  const { runAI, runSkill, toast } = useSonic();
  const [docs, setDocs] = useState<DocEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const active = docs.find((d) => d.id === activeId) ?? null;

  const addFiles = async (files: FileList) => {
    setError('');
    for (const file of Array.from(files)) {
      if (!isSupportedDocument(file)) { setError(`${file.name}: unsupported type.`); continue; }
      try {
        const doc = await extractDocument(file);
        const entry: DocEntry = { ...doc, id: `${Date.now()}-${file.name}`, size: file.size };
        setDocs((prev) => [entry, ...prev]);
        setActiveId(entry.id);
        if (doc.note) setError(doc.note);
      } catch (err) {
        setError(err instanceof Error ? err.message : `${file.name} could not be read.`);
      }
    }
  };

  const summarize = async () => {
    if (!active) return;
    if (!state.keys.length) { toast('Summarising needs an AI key.', 'warn'); return; }
    setBusy(true);
    setAnswer('');
    const result = await runSkill('doc.summarize', { text: active.text });
    setAnswer(result.ok ? result.output : (result.error ?? 'Summary failed.'));
    setBusy(false);
  };

  const ask = async () => {
    if (!active || !question.trim()) return;
    if (!state.keys.length) { toast('Answering needs an AI key.', 'warn'); return; }
    setBusy(true);
    setAnswer('');
    try {
      const text = await runAI(
        `Document "${active.name}" (${active.pages ?? 'unknown'} pages) content:\n\n${active.text.slice(0, 14000)}\n\nQuestion: ${question}\n\nAnswer only from the document. If the answer is not present, say so.`,
      );
      setAnswer(text);
    } catch (err) {
      setAnswer(err instanceof Error ? err.message : 'The question failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={() => fileRef.current?.click()}><Icon name="upload" className="h-3.5 w-3.5" />Choose documents</Button>
        <input ref={fileRef} type="file" multiple accept=".pdf,.docx,.txt,.csv,.json,.md,.log" className="hidden" onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />
        <span className="text-[11px] text-slate-500">PDF · DOCX · TXT · CSV · JSON · MD — read locally in this browser.</span>
      </div>

      {error && <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-200">{error}</p>}

      {docs.length === 0 ? (
        <Empty icon="doc" title="No documents open">Pick a file. Text is extracted on this device; only what you send for summarising leaves it.</Empty>
      ) : (
        <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)]">
          <ul className="space-y-1">
            {docs.map((doc) => (
              <li key={doc.id}>
                <button
                  type="button"
                  onClick={() => { setActiveId(doc.id); setAnswer(''); }}
                  className={`w-full rounded-lg border px-2.5 py-2 text-left transition ${activeId === doc.id ? 'border-cyan-400/40 bg-cyan-400/10' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'}`}
                >
                  <p className="truncate text-[12px] text-slate-200">{doc.name}</p>
                  <p className="text-[10px] text-slate-500">{prettyBytes(doc.size)}{doc.pages ? ` · ${doc.pages}p` : ''}{doc.truncated ? ' · truncated' : ''}</p>
                </button>
              </li>
            ))}
          </ul>

          <div className="space-y-2">
            {active && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="info">{active.mimeType || 'file'}</Badge>
                  {active.truncated && <Badge tone="warn">first 200k chars</Badge>}
                  <Button size="sm" variant="subtle" onClick={() => void summarize()} disabled={busy}><Icon name="sparkles" className="h-3.5 w-3.5" />Summarize</Button>
                  <Button size="sm" variant="subtle" onClick={() => downloadText(`${active.name.replace(/\.[^.]+$/, '')}-text.txt`, active.text)}><Icon name="download" className="h-3.5 w-3.5" />Export text</Button>
                </div>
                <div className="flex items-end gap-2">
                  <Field label="Ask about this document">
                    <Input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What are the key dates?" onKeyDown={(e) => { if (e.key === 'Enter') void ask(); }} />
                  </Field>
                  <Button size="sm" variant="primary" onClick={() => void ask()} disabled={busy || !question.trim()}>Ask</Button>
                </div>
                {answer && (
                  <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] p-3">
                    <p className="label mb-1">Answer</p>
                    <pre className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-slate-200">{answer}</pre>
                    {answer && <Button size="sm" variant="ghost" className="mt-1" onClick={() => downloadText(`${active.name}-answer.txt`, answer)}>Export answer</Button>}
                  </div>
                )}
                <div className="rounded-xl border border-white/[0.07] bg-black/30 p-3">
                  <p className="label mb-1">Extracted text · {active.text.length.toLocaleString()} chars</p>
                  <pre className="max-h-[320px] overflow-auto whitespace-pre-wrap text-[11.5px] leading-relaxed text-slate-400">{active.text.slice(0, 20000) || '(no extractable text)'}</pre>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      <p className="text-[11px] text-slate-500">Documents live in this tab only — nothing is uploaded to a server. Use Visual Hub for images and OCR-capable providers.</p>
    </div>
  );
}
