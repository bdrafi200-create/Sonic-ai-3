import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, Pencil, Search, Trash2 } from 'lucide-react';
import { useChatStore } from '../store/useChatStore';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { timeAgo } from '../lib/format';
import { Badge, Button, EmptyState, Field, IconButton, Modal, Panel, TextInput } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

export default function HistoryPage() {
  const conversations = useChatStore((state) => state.conversations);
  const select = useChatStore((state) => state.select);
  const remove = useChatStore((state) => state.remove);
  const rename = useChatStore((state) => state.rename);
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return conversations;
    return conversations.filter((conversation) => {
      if (conversation.title.toLowerCase().includes(needle)) return true;
      return conversation.messages.some((message) => message.content.toLowerCase().includes(needle));
    });
  }, [conversations, query]);

  return (
    <div>
      <PageHeader
        title="Conversations"
        description="Stored in this browser's IndexedDB. Deleting one here removes it permanently from this device."
        icon={<History size={18} />}
        actions={<Badge tone="aqua">{conversations.length} saved</Badge>}
      />

      <div className="relative mb-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
        <TextInput
          className="pl-8"
          placeholder="Search titles and message text…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search conversations"
        />
      </div>

      <Panel>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<History size={26} />}
            title={conversations.length ? 'Nothing matches that search' : 'No conversations yet'}
            hint={conversations.length ? 'Try another keyword.' : 'Start a conversation from the Assistant page; it is saved automatically.'}
            action={
              <Button variant="primary" onClick={() => navigate('/assistant')}>
                Open assistant
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-white/[0.05]">
            {filtered.map((conversation) => {
              const last = conversation.messages[conversation.messages.length - 1];
              return (
                <li key={conversation.id} className="group flex items-start gap-3 px-4 py-3">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => {
                      select(conversation.id);
                      navigate('/assistant');
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-[13px] font-semibold text-ink">{conversation.title}</p>
                      <span className="text-[10px] text-mute/60">{timeAgo(conversation.updatedAt)}</span>
                      {conversation.messages.some((message) => message.demo) ? <Badge tone="plasma">demo</Badge> : null}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-mute">
                      {last ? `${last.role === 'user' ? 'You' : 'SONIC'}: ${last.content.replace(/\s+/g, ' ')}` : 'Empty conversation'}
                    </p>
                  </button>
                  <div className="flex shrink-0 items-center gap-1 opacity-70 group-hover:opacity-100">
                    <span className="mr-1 text-[10px] text-mute/60">{conversation.messages.length} msg</span>
                    <IconButton label="Rename conversation" className="h-8 w-8" onClick={() => setEditing({ id: conversation.id, title: conversation.title })}>
                      <Pencil size={13} />
                    </IconButton>
                    <IconButton
                      label="Delete conversation"
                      className="h-8 w-8 hover:border-coral/40 hover:text-coral"
                      onClick={async () => {
                        const approved = await confirm(`Delete “${conversation.title}” and its ${conversation.messages.length} messages?`, {
                          title: 'Delete conversation',
                          confirmLabel: 'Delete',
                        });
                        if (approved) await remove(conversation.id);
                      }}
                    >
                      <Trash2 size={13} />
                    </IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Rename conversation"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={async () => {
                if (editing) await rename(editing.id, editing.title);
                setEditing(null);
              }}
            >
              Save
            </Button>
          </>
        }
      >
        <Field label="Title">
          <TextInput
            value={editing?.title ?? ''}
            onChange={(event) => setEditing((current) => (current ? { ...current, title: event.target.value } : current))}
          />
        </Field>
      </Modal>
    </div>
  );
}
