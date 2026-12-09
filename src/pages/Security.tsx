import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, Eraser, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { clearApiKey, getApiKey, maskKey } from '../lib/security/vault';
import { useVault } from '../store/useVault';
import { useSettings } from '../store/useSettings';
import { useRuntime } from '../store/useRuntime';
import { useChatStore } from '../store/useChatStore';
import { clearMemories, listMemories } from '../lib/memory/memoryStore';
import { clearStore, listRecords, stores } from '../lib/db';
import type { ProjectRecord } from '../types';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { formatDateTime, timeAgo } from '../lib/format';
import { Badge, Button, KeyValue, Panel, Stat } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

export default function SecurityPage() {
  const hasKey = useVault((state) => state.hasKey);
  const persistence = useVault((state) => state.persistence);
  const updatedAt = useVault((state) => state.updatedAt);
  const refresh = useVault((state) => state.refresh);
  const activity = useRuntime((state) => state.activity);
  const log = useRuntime((state) => state.log);
  const notify = useRuntime((state) => state.notify);
  const clearActivity = useRuntime((state) => state.clearActivity);
  const conversations = useChatStore((state) => state.conversations);
  const clearAllConversations = useChatStore((state) => state.clearAll);
  const settings = useSettings();
  const confirm = useConfirm();
  const [masked, setMasked] = useState('not set');
  const [counts, setCounts] = useState({ memories: 0, projects: 0 });
  const [permissions, setPermissions] = useState<Record<string, string>>({});

  const load = async () => {
    const key = await getApiKey();
    setMasked(maskKey(key));
    const [memories, projects] = await Promise.all([
      listMemories(),
      listRecords<ProjectRecord>(stores.projects),
    ]);
    setCounts({ memories: memories.length, projects: projects.length });
    await refresh();
    const nav = navigator.permissions as Permissions | undefined;
    if (nav?.query) {
      const read = async (name: string) => {
        try {
          const status = await nav.query({ name } as PermissionDescriptor);
          return status.state;
        } catch {
          return 'not exposed';
        }
      };
      setPermissions({
        microphone: await read('microphone'),
        clipboard: await read('clipboard-read'),
      });
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeKey = async () => {
    const approved = await confirm('Remove the stored API key from this browser? The assistant will stop calling Gemini until a new key is added.', {
      title: 'Remove API key',
      confirmLabel: 'Remove key',
    });
    if (!approved) return;
    await clearApiKey();
    await refresh();
    await load();
    log('security', 'API key removed from the local vault', 'warn');
    notify('Key removed', 'No API key is stored in this browser now.', 'warn');
  };

  const wipeMemories = async () => {
    const approved = await confirm(`Delete all ${counts.memories} memories? This cannot be undone.`, {
      title: 'Delete all memories',
      confirmLabel: 'Delete memories',
    });
    if (!approved) return;
    await clearMemories();
    log('security', 'All memories deleted', 'warn');
    await load();
  };

  const wipeConversations = async () => {
    const approved = await confirm(`Delete all ${conversations.length} conversations? This cannot be undone.`, {
      title: 'Delete all conversations',
      confirmLabel: 'Delete conversations',
    });
    if (!approved) return;
    await clearAllConversations();
    log('security', 'All conversations deleted', 'warn');
  };

  const wipeEverything = async () => {
    const approved = await confirm(
      'Erase every local record: conversations, memories, projects, agent tasks, settings, logs and the API key. The app returns to a clean state. This cannot be undone.',
      { title: 'Erase all local data', confirmLabel: 'Erase everything' },
    );
    if (!approved) return;
    await Promise.all([
      clearStore(stores.conversations),
      clearStore(stores.memories),
      clearStore(stores.projects),
      clearStore(stores.vault),
      clearApiKey(),
    ]);
    useChatStore.setState({ conversations: [], activeId: null, error: null });
    useRuntime.setState({ activity: [], notifications: [], tasks: [], voiceState: 'idle' });
    settings.reset();
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of Object.keys(storage)) {
        if (key.startsWith('sonic.')) storage.removeItem(key);
      }
    }
    notify('Local data erased', 'All SONIC records were removed from this browser.', 'success');
    window.setTimeout(() => window.location.reload(), 600);
  };

  return (
    <div>
      <PageHeader
        title="Security Center"
        description="Your key, your permissions, your data. Everything is inspectable and removable from this page."
        icon={<ShieldCheck size={18} />}
        actions={<Badge tone={hasKey ? 'mint' : 'coral'}>{hasKey ? 'key stored' : 'no key'}</Badge>}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <KeyRound size={12} /> API key vault
          </h2>
          <KeyValue label="Status" value={hasKey ? <Badge tone="mint">present</Badge> : <Badge tone="coral">missing</Badge>} />
          <KeyValue label="Key" value={<span className="font-mono">{masked}</span>} />
          <KeyValue label="Storage" value={persistence === 'session' ? 'This session only' : persistence === 'persistent' ? 'Browser IndexedDB' : '—'} />
          <KeyValue label="Updated" value={updatedAt ? formatDateTime(updatedAt) : '—'} />
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Link to="/settings">
              <Button size="sm" variant="primary">
                Manage key
              </Button>
            </Link>
            <Button size="sm" variant="danger" onClick={() => void removeKey()} disabled={!hasKey}>
              <Trash2 size={11} /> Remove key
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-mute/70">
            The key is only read to build requests to generativelanguage.googleapis.com. It is never logged, placed in a URL or sent
            anywhere else. A browser cannot use hardware-backed storage; the native shells would use Android Keystore / OS keychain.
          </p>
        </Panel>

        <Panel className="p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <Lock size={12} /> Permissions
          </h2>
          <div className="space-y-2">
            {[
              { label: 'Microphone', state: permissions.microphone, detail: 'Requested only when you start voice input.' },
              {
                label: 'Notifications',
                state: 'Notification' in window ? Notification.permission : 'unsupported',
                detail: 'Optional system alerts for agent completion.',
              },
              { label: 'Clipboard', state: permissions.clipboard, detail: 'Only when a skill reads or writes it, with confirmation.' },
            ].map((row) => (
              <div key={row.label} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-ink">{row.label}</p>
                  <Badge tone={row.state === 'granted' ? 'mint' : row.state === 'denied' ? 'coral' : 'mute'}>{row.state ?? 'ask on use'}</Badge>
                </div>
                <p className="mt-0.5 text-[10px] text-mute">{row.detail}</p>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Link to="/devices">
              <Button size="sm" variant="soft">
                Test permissions
              </Button>
            </Link>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                if (!('Notification' in window)) return;
                const result = await Notification.requestPermission();
                setPermissions((current) => ({ ...current, notifications: result }));
                notify('Notifications', `Permission: ${result}`, result === 'granted' ? 'success' : 'warn');
              }}
            >
              Ask for notifications
            </Button>
          </div>
        </Panel>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel className="p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
            <Database size={12} /> Local data
          </h2>
          <div className="mb-2 grid grid-cols-3 gap-2">
            <Stat label="Memories" value={counts.memories} />
            <Stat label="Conversations" value={conversations.length} tone="mint" />
            <Stat label="Projects" value={counts.projects} tone="plasma" />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="soft" onClick={() => void wipeMemories()} disabled={counts.memories === 0}>
              Delete memories
            </Button>
            <Button size="sm" variant="soft" onClick={() => void wipeConversations()} disabled={conversations.length === 0}>
              Delete conversations
            </Button>
            <Button size="sm" variant="danger" onClick={() => void wipeEverything()}>
              <Eraser size={11} /> Erase everything
            </Button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-mute/70">
            Records live in IndexedDB and localStorage on this device only. “Erase everything” also clears the key and reloads the app.
          </p>
        </Panel>

        <Panel className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Audit trail</h2>
            <Button size="sm" variant="ghost" onClick={clearActivity} disabled={activity.length === 0}>
              Clear log
            </Button>
          </div>
          <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
            {activity.length === 0 ? (
              <p className="py-8 text-center text-[11px] text-mute">No activity recorded yet.</p>
            ) : (
              activity.slice(0, 60).map((entry) => (
                <div key={entry.id} className="flex items-start gap-2 text-[11px]">
                  <span
                    className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                      entry.level === 'error' ? 'bg-coral' : entry.level === 'warn' ? 'bg-plasma' : 'bg-aqua/60'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="break-words leading-relaxed text-mute">{entry.message}</p>
                    <p className="text-[10px] text-mute/50">
                      {entry.category} · {timeAgo(entry.at)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      <Panel className="mt-3 p-4">
        <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">What this app never does</h2>
        <ul className="grid gap-1.5 text-[11px] leading-relaxed text-mute sm:grid-cols-2">
          <li>· No telemetry, analytics or ad pixels.</li>
          <li>· No server-side storage of your chats or key.</li>
          <li>· No silent sensitive actions — confirmation is required.</li>
          <li>· No background listening once the tab closes.</li>
          <li>· No Firebase, no third-party SDKs beyond the AI provider you call.</li>
          <li>· No paid subscription or automatic plan upgrade.</li>
        </ul>
        <p className="mt-2 text-[10px] text-mute/60">Vault metadata is stored beside the key and can be removed with it.</p>
      </Panel>
    </div>
  );
}
