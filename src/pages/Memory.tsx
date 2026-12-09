import { useEffect, useMemo, useState } from 'react';
import { MemoryStick, Pencil, Pin, PinOff, Plus, Search, Trash2 } from 'lucide-react';
import type { MemoryKind, MemoryRecord } from '../types';
import { deleteMemory, listMemories, memoryStats, saveMemory, updateMemory } from '../lib/memory/memoryStore';
import { timeAgo } from '../lib/format';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { Badge, Button, EmptyState, Field, IconButton, Modal, Panel, Select, Stat, Textarea, TextInput } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';
import { useRuntime } from '../store/useRuntime';

const KINDS: { id: MemoryKind; label: string; tone: 'aqua' | 'mint' | 'plasma' | 'mute' }[] = [
  { id: 'fact', label: 'Fact', tone: 'aqua' },
  { id: 'preference', label: 'Preference', tone: 'mint' },
  { id: 'project', label: 'Project', tone: 'plasma' },
  { id: 'conversation', label: 'Conversation', tone: 'mute' },
];

export default function MemoryPage() {
  const [memories, setMemories] = useState<MemoryRecord[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | MemoryKind>('all');
  const [editing, setEditing] = useState<MemoryRecord | null>(null);
  const [draft, setDraft] = useState('');
  const [kind, setKind] = useState<MemoryKind>('fact');
  const [tags, setTags] = useState('');
  const [open, setOpen] = useState(false);
  const confirm = useConfirm();
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);

  const refresh = async () => setMemories(await listMemories());

  useEffect(() => {
    void refresh();
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return memories.filter((memory) => {
      if (filter !== 'all' && memory.kind !== filter) return false;
      if (!needle) return true;
      return `${memory.text} ${memory.tags.join(' ')}`.toLowerCase().includes(needle);
    });
  }, [memories, query, filter]);

  const stats = memoryStats(memories);

  const openNew = () => {
    setEditing(null);
    setDraft('');
    setKind('fact');
    setTags('');
    setOpen(true);
  };

  const openEdit = (memory: MemoryRecord) => {
    setEditing(memory);
    setDraft(memory.text);
    setKind(memory.kind);
    setTags(memory.tags.join(', '));
    setOpen(true);
  };

  const submit = async () => {
    if (!draft.trim()) return;
    if (editing) {
      await updateMemory(editing.id, {
        text: draft.trim(),
        kind,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      });
      notify('Memory updated', draft.slice(0, 80), 'success');
    } else {
      await saveMemory({
        text: draft.trim(),
        kind,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      });
      notify('Memory saved', draft.slice(0, 80), 'success');
    }
    log('memory', `${editing ? 'Updated' : 'Saved'} a memory (${kind})`);
    setOpen(false);
    await refresh();
  };

  const remove = async (memory: MemoryRecord) => {
    const approved = await confirm(`Delete this memory permanently?\n\n“${memory.text.slice(0, 160)}”`, {
      title: 'Delete memory',
      confirmLabel: 'Delete',
    });
    if (!approved) return;
    await deleteMemory(memory.id);
    log('security', 'Deleted a memory record');
    await refresh();
  };

  return (
    <div>
      <PageHeader
        title="Memory Core"
        description="Facts, preferences and project notes stored only in this browser. Retrieval is local keyword matching — no embedding service, no upload."
        icon={<MemoryStick size={18} />}
        actions={
          <Button variant="primary" onClick={openNew}>
            <Plus size={14} /> Add memory
          </Button>
        }
      />

      <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Total" value={stats.total} hint="records on this device" />
        <Stat label="Pinned" value={stats.pinned} hint="always considered" tone="mint" />
        <Stat label="Facts" value={stats.byKind.fact ?? 0} tone="aqua" />
        <Stat label="Preferences" value={stats.byKind.preference ?? 0} tone="plasma" />
      </div>

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
          <TextInput
            className="pl-8"
            placeholder="Search memories…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search memories"
          />
        </div>
        <Select value={filter} onChange={(event) => setFilter(event.target.value as 'all' | MemoryKind)} aria-label="Filter by kind" className="sm:w-44">
          <option value="all">All kinds</option>
          {KINDS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </Select>
      </div>

      <Panel>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<MemoryStick size={26} />}
            title={memories.length ? 'No memory matches that search' : 'Memory is empty'}
            hint={memories.length ? 'Try a different keyword or clear the filter.' : 'Save a fact, a preference or a project note. Memories are included in the assistant context when relevant.'}
            action={
              <Button variant="primary" onClick={openNew}>
                <Plus size={14} /> Add your first memory
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {filtered.map((memory) => (
              <li key={memory.id} className="group flex items-start gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <Badge tone={KINDS.find((item) => item.id === memory.kind)?.tone ?? 'mute'}>{memory.kind}</Badge>
                    {memory.pinned ? <Badge tone="mint">pinned</Badge> : null}
                    {memory.tags.map((tag) => (
                      <span key={tag} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-mute">
                        #{tag}
                      </span>
                    ))}
                    <span className="text-[10px] text-mute/60">{timeAgo(memory.updatedAt)}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink/90">{memory.text}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                  <IconButton
                    label={memory.pinned ? 'Unpin memory' : 'Pin memory'}
                    className="h-8 w-8"
                    onClick={async () => {
                      await updateMemory(memory.id, { pinned: !memory.pinned });
                      await refresh();
                    }}
                  >
                    {memory.pinned ? <PinOff size={13} /> : <Pin size={13} />}
                  </IconButton>
                  <IconButton label="Edit memory" className="h-8 w-8" onClick={() => openEdit(memory)}>
                    <Pencil size={13} />
                  </IconButton>
                  <IconButton label="Delete memory" className="h-8 w-8 hover:border-coral/40 hover:text-coral" onClick={() => void remove(memory)}>
                    <Trash2 size={13} />
                  </IconButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit memory' : 'New memory'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void submit()} disabled={!draft.trim()}>
              {editing ? 'Save changes' : 'Save memory'}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-left">
          <Field label="Memory">
            <Textarea rows={4} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="e.g. I prefer replies in Bengali with English technical terms." />
          </Field>
          <Field label="Kind">
            <Select value={kind} onChange={(event) => setKind(event.target.value as MemoryKind)}>
              {KINDS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Tags" hint="Comma separated, used by local keyword retrieval.">
            <TextInput value={tags} onChange={(event) => setTags(event.target.value)} placeholder="work, bengali, style" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
