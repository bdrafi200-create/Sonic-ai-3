import { useMemo, useRef, useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { MEMORY_CATEGORIES, createMemory, exportMemories, importMemories, searchMemories } from '../../lib/memory';
import type { MemoryCategory } from '../../lib/types';
import { formatRelative } from '../../lib/util';
import { Badge, Button, Empty, Field, Icon, Input, Select, Textarea } from '../ui';

export default function MemoryPanel() {
  const { state, set } = useApp();
  const { toast, confirm } = useSonic();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MemoryCategory | 'all'>('all');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<MemoryCategory>('note');
  const [editing, setEditing] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const visible = useMemo(() => {
    const base = query.trim() ? searchMemories(state.memories, query) : [...state.memories].sort((a, b) => b.updatedAt - a.updatedAt);
    return filter === 'all' ? base : base.filter((m) => m.category === filter);
  }, [state.memories, query, filter]);

  const add = () => {
    if (!content.trim()) return;
    const entry = createMemory({ title: title || content.slice(0, 60), content, category, source: 'manual' });
    set((prev) => ({ ...prev, memories: [entry, ...prev.memories] }));
    setTitle('');
    setContent('');
    toast('Memory saved', 'ok');
  };

  const saveEdit = (id: string) => {
    set((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === id ? { ...m, content: editText, updatedAt: Date.now() } : m)),
    }));
    setEditing(null);
    toast('Memory updated', 'ok');
  };

  const remove = async (id: string, text: string) => {
    const approved = await confirm(`Delete this memory?\n\n"${text.slice(0, 200)}"`);
    if (!approved) return;
    set((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== id) }));
  };

  const onImport = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text());
      const imported = importMemories(parsed);
      set((prev) => ({ ...prev, memories: [...imported, ...prev.memories] }));
      toast(`Imported ${imported.length} memories`, 'ok');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Import failed', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass-soft p-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Title (optional)">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Preferred language" />
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value as MemoryCategory)}>
              {MEMORY_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </Field>
        </div>
        <div className="mt-2">
          <Field label="What should SONIC remember?" hint="Only what you add here (or approve with “remember that…”) is stored.">
            <Textarea rows={2} value={content} onChange={(e) => setContent(e.target.value)} placeholder="I prefer tea over coffee and work in the evenings." />
          </Field>
        </div>
        <div className="mt-2 flex justify-end">
          <Button variant="primary" size="sm" onClick={add} disabled={!content.trim()}>
            <Icon name="plus" className="h-3.5 w-3.5" />Save memory
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Icon name="search" className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search memories" className="pl-8" />
        </div>
        <Select value={filter} onChange={(e) => setFilter(e.target.value as MemoryCategory | 'all')} className="w-auto">
          <option value="all">All categories</option>
          {MEMORY_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
        <Button size="sm" variant="subtle" onClick={() => {
          import('../../lib/util').then(({ downloadText }) => downloadText(`sonic-memory-${new Date().toISOString().slice(0, 10)}.json`, exportMemories(state.memories), 'application/json'));
        }}>
          <Icon name="download" className="h-3.5 w-3.5" />Export
        </Button>
        <Button size="sm" variant="subtle" onClick={() => importRef.current?.click()}>
          <Icon name="upload" className="h-3.5 w-3.5" />Import
        </Button>
        <input ref={importRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ''; }} />
        <Button size="sm" variant="danger" onClick={async () => {
          if (!state.memories.length) return;
          if (await confirm(`Delete all ${state.memories.length} memories? This cannot be undone.`)) {
            set((prev) => ({ ...prev, memories: [] }));
          }
        }}>
          <Icon name="trash" className="h-3.5 w-3.5" />Clear
        </Button>
      </div>

      {visible.length === 0 ? (
        <Empty icon="memory" title="No memories match">Save a fact above, or tell SONIC “remember that…” in chat.</Empty>
      ) : (
        <ul className="space-y-2">
          {visible.map((m) => (
            <li key={m.id} className="glass-soft p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">{m.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone="info">{m.category}</Badge>
                    <span className="text-[10px] text-slate-500">updated {formatRelative(m.updatedAt)}</span>
                    {m.source && <span className="text-[10px] text-slate-600">via {m.source}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {editing === m.id ? (
                    <>
                      <Button size="sm" variant="primary" onClick={() => saveEdit(m.id)}>Save</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
                    </>
                  ) : (
                    <>
                      <Button size="sm" variant="ghost" aria-label="Edit memory" onClick={() => { setEditing(m.id); setEditText(m.content); }}><Icon name="code" className="h-3.5 w-3.5" /></Button>
                      <Button size="sm" variant="ghost" aria-label="Delete memory" onClick={() => void remove(m.id, m.content)}><Icon name="trash" className="h-3.5 w-3.5" /></Button>
                    </>
                  )}
                </div>
              </div>
              {editing === m.id ? (
                <Textarea rows={3} value={editText} onChange={(e) => setEditText(e.target.value)} className="mt-2" />
              ) : (
                <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-slate-300">{m.content}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
