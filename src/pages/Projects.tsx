import { useEffect, useState } from 'react';
import { FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ProjectRecord } from '../types';
import { deleteRecord, listRecords, newId, putRecord, stores } from '../lib/db';
import { timeAgo } from '../lib/format';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { Badge, Button, EmptyState, Field, IconButton, Modal, Panel, Select, Textarea, TextInput } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';
import { useRuntime } from '../store/useRuntime';

const STATUS_TONE = { active: 'aqua', paused: 'plasma', done: 'mint' } as const;

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRecord | null>(null);
  const [form, setForm] = useState({ name: '', description: '', status: 'active' as ProjectRecord['status'], notes: '' });
  const confirm = useConfirm();
  const notify = useRuntime((state) => state.notify);

  const refresh = async () => {
    const items = await listRecords<ProjectRecord>(stores.projects);
    setProjects(items.sort((a, b) => b.updatedAt - a.updatedAt));
  };

  useEffect(() => {
    void refresh();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm({ name: '', description: '', status: 'active', notes: '' });
    setOpen(true);
  };

  const openEdit = (project: ProjectRecord) => {
    setEditing(project);
    setForm({ name: project.name, description: project.description, status: project.status, notes: project.notes });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) return;
    const now = Date.now();
    const record: ProjectRecord = editing
      ? { ...editing, ...form, name: form.name.trim(), updatedAt: now }
      : {
          id: newId('proj'),
          ...form,
          name: form.name.trim(),
          createdAt: now,
          updatedAt: now,
        };
    await putRecord(stores.projects, record);
    notify(editing ? 'Project updated' : 'Project created', record.name, 'success');
    setOpen(false);
    await refresh();
  };

  const remove = async (project: ProjectRecord) => {
    const approved = await confirm(`Delete the project “${project.name}”? Its notes will be lost.`, {
      title: 'Delete project',
      confirmLabel: 'Delete',
    });
    if (!approved) return;
    await deleteRecord(stores.projects, project.id);
    await refresh();
  };

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Lightweight local workspaces: a goal, notes and status. They are included in memory-style context only when you reference them."
        icon={<FolderKanban size={18} />}
        actions={
          <Button variant="primary" onClick={openNew}>
            <Plus size={14} /> New project
          </Button>
        }
      />

      {projects.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<FolderKanban size={26} />}
            title="No projects yet"
            hint="Create one to keep a goal and its notes together on this device."
            action={
              <Button variant="primary" onClick={openNew}>
                <Plus size={14} /> Create project
              </Button>
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Panel key={project.id} className="group flex flex-col p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <Badge tone={STATUS_TONE[project.status]}>{project.status}</Badge>
                <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100">
                  <IconButton label="Edit project" className="h-7 w-7" onClick={() => openEdit(project)}>
                    <Pencil size={12} />
                  </IconButton>
                  <IconButton label="Delete project" className="h-7 w-7 hover:border-coral/40 hover:text-coral" onClick={() => void remove(project)}>
                    <Trash2 size={12} />
                  </IconButton>
                </div>
              </div>
              <h2 className="font-display text-sm font-semibold text-ink">{project.name}</h2>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-mute">{project.description || 'No description'}</p>
              {project.notes ? (
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap rounded-lg border border-white/5 bg-black/20 p-2 text-[11px] leading-relaxed text-mute/90">
                  {project.notes}
                </p>
              ) : null}
              <p className="mt-auto pt-2 text-[10px] text-mute/60">updated {timeAgo(project.updatedAt)}</p>
            </Panel>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit project' : 'New project'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => void save()} disabled={!form.name.trim()}>
              Save project
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-left">
          <Field label="Name">
            <TextInput value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="SONIC mobile build" />
          </Field>
          <Field label="Description">
            <TextInput value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="One-line goal" />
          </Field>
          <Field label="Status">
            <Select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as ProjectRecord['status'] })}>
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="done">Done</option>
            </Select>
          </Field>
          <Field label="Notes">
            <Textarea rows={5} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Decisions, links, next steps…" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
