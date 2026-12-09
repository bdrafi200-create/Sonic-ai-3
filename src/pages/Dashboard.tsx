import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  Clock3,
  Database,
  HardDrive,
  Image,
  KeyRound,
  Mic,
  MemoryStick,
  Radio,
  Sparkles,
  Terminal,
  Wrench,
  Zap,
} from 'lucide-react';
import { useRuntime } from '../store/useRuntime';
import { useSettings } from '../store/useSettings';
import { useVault } from '../store/useVault';
import { useChatStore } from '../store/useChatStore';
import { listMemories } from '../lib/memory/memoryStore';
import { skills } from '../lib/skills/registry';
import { speechSupport } from '../lib/voice/speech';
import { formatBytes, timeAgo } from '../lib/format';
import { HolographicAvatar, type AvatarMode } from '../components/avatar/HolographicAvatar';
import { ChatPanel } from '../components/chat/ChatPanel';
import { Badge, Button, Panel, Stat } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

const QUICK_ACTIONS = [
  { to: '/assistant?listen=1', label: 'Talk to SONIC', icon: Mic, tone: 'text-mint' },
  { to: '/agent', label: 'New agent task', icon: Bot, tone: 'text-plasma' },
  { to: '/visual', label: 'Visual Hub', icon: Image, tone: 'text-aqua' },
  { to: '/memory', label: 'Memory core', icon: MemoryStick, tone: 'text-aqua' },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'Working late';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const voiceState = useRuntime((state) => state.voiceState);
  const activity = useRuntime((state) => state.activity);
  const tasks = useRuntime((state) => state.tasks);
  const notifications = useRuntime((state) => state.notifications);
  const settings = useSettings();
  const hasKey = useVault((state) => state.hasKey);
  const conversations = useChatStore((state) => state.conversations);
  const [memories, setMemories] = useState(0);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);

  useEffect(() => {
    void listMemories().then((items) => setMemories(items.length));
    void navigator.storage?.estimate?.().then((estimate) =>
      setStorage({ usage: estimate.usage ?? 0, quota: estimate.quota ?? 0 }),
    );
  }, []);

  const mode: AvatarMode = voiceState;
  const runningTask = tasks.find((task) => task.status === 'running');
  const unread = notifications.filter((notification) => !notification.read).length;
  const recentMemoryActivity = activity.filter((entry) => entry.category === 'memory').slice(0, 3);

  return (
    <div>
      <PageHeader
        title={`${greeting()} — I'm SONIC.`}
        description="A holographic assistant that runs on your device, with your own API key. Voice, memory, files and an approval-gated agent are live below."
        icon={<BrainCircuit size={18} />}
        actions={
          <>
            <Badge tone={hasKey ? 'mint' : settings.demoMode ? 'plasma' : 'coral'}>
              <KeyRound size={10} /> {hasKey ? 'Key stored locally' : settings.demoMode ? 'Demo mode' : 'No key'}
            </Badge>
            <Badge tone="aqua">{settings.model.replace('gemini-', 'gemini ')}</Badge>
          </>
        }
      />

      <div className="grid gap-3 xl:grid-cols-[280px_minmax(0,1fr)_minmax(0,400px)]">
        {/* Left: system information */}
        <div className="order-2 space-y-3 xl:order-1">
          <Panel className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">System status</h2>
              <span className="flex items-center gap-1.5 text-[10px] text-mint">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" /> online
              </span>
            </div>
            <ul className="space-y-2.5 text-xs">
              {[
                {
                  icon: BrainCircuit,
                  label: 'AI brain',
                  value: settings.demoMode ? 'Demo (simulated)' : hasKey ? 'Connected' : 'Key required',
                  tone: settings.demoMode ? 'text-plasma' : hasKey ? 'text-mint' : 'text-coral',
                },
                {
                  icon: Mic,
                  label: 'Voice',
                  value: speechSupport.recognition ? 'Input + output' : speechSupport.synthesis ? 'Output only' : 'Unavailable',
                  tone: speechSupport.recognition ? 'text-mint' : 'text-plasma',
                },
                { icon: MemoryStick, label: 'Memories', value: `${memories} saved locally`, tone: 'text-ink' },
                { icon: Wrench, label: 'Skills', value: `${skills.length} registered`, tone: 'text-ink' },
                {
                  icon: HardDrive,
                  label: 'Storage',
                  value: storage ? `${formatBytes(storage.usage)} of ${formatBytes(storage.quota)}` : 'measuring…',
                  tone: 'text-ink',
                },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <li key={row.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-mute">
                      <Icon size={13} className="opacity-70" /> {row.label}
                    </span>
                    <span className={`text-right text-[11px] font-medium ${row.tone}`}>{row.value}</span>
                  </li>
                );
              })}
            </ul>
          </Panel>

          <Panel className="p-4">
            <h2 className="mb-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Quick actions</h2>
            <div className="grid grid-cols-2 gap-1.5">
              {QUICK_ACTIONS.map((action) => {
                const Icon = action.icon;
                return (
                  <Link
                    key={action.to}
                    to={action.to}
                    className="group flex flex-col gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 transition-colors hover:border-aqua/25 hover:bg-aqua/[0.05]"
                  >
                    <Icon size={16} className={action.tone} />
                    <span className="text-[11px] font-medium leading-tight text-ink/85">{action.label}</span>
                  </Link>
                );
              })}
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Recent activity</h2>
              <Link to="/developer" className="text-[10px] text-aqua hover:underline">
                all logs
              </Link>
            </div>
            {activity.length === 0 ? (
              <p className="py-3 text-[11px] leading-relaxed text-mute/70">
                Nothing yet. Send a message or run an agent task and the audit trail appears here.
              </p>
            ) : (
              <ul className="space-y-2">
                {activity.slice(0, 4).map((entry) => (
                  <li key={entry.id} className="flex items-start gap-2 text-[11px] leading-relaxed">
                    <span
                      className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${
                        entry.level === 'error' ? 'bg-coral' : entry.level === 'warn' ? 'bg-plasma' : 'bg-aqua/70'
                      }`}
                    />
                    <span className="min-w-0 flex-1 text-mute">
                      <span className="line-clamp-2">{entry.message}</span>
                      <span className="ml-1 text-mute/50">{timeAgo(entry.at)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        {/* Center: holographic avatar + hub */}
        <div className="order-1 space-y-3 xl:order-2">
          <Panel className="relative overflow-hidden p-0">
            <div className="relative h-[300px] sm:h-[360px] lg:h-[400px]">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(54,221,242,0.13),transparent_62%)]" />
              <HolographicAvatar
                mode={mode}
                quality={settings.avatar.quality}
                reduceMotion={settings.avatar.reduceMotion}
                className="absolute inset-0"
              />

              {/* HUD frame */}
              <div className="pointer-events-none absolute inset-3 rounded-xl border border-aqua/[0.09]" />
              <div className="pointer-events-none absolute left-3 top-3 h-5 w-5 border-l border-t border-aqua/40" />
              <div className="pointer-events-none absolute right-3 top-3 h-5 w-5 border-r border-t border-aqua/40" />
              <div className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 border-b border-l border-aqua/40" />
              <div className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 border-b border-r border-aqua/40" />

              <div className="absolute left-5 top-4 flex items-center gap-2">
                <Badge tone={mode === 'idle' ? 'aqua' : mode === 'thinking' ? 'plasma' : 'mint'}>
                  <span className="h-1 w-1 animate-pulse rounded-full bg-current" /> {mode}
                </Badge>
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-mute/60">sonic.core</span>
              </div>

              <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-1.5 pb-4">
                <p className="font-display text-sm font-semibold tracking-[0.14em] text-ink/90">SONIC AI ULTIMATE</p>
                <p className="max-w-xs text-center text-[11px] leading-relaxed text-mute">
                  {mode === 'thinking'
                    ? 'Reasoning about your request…'
                    : mode === 'listening'
                      ? 'Listening — speak naturally.'
                      : mode === 'speaking'
                        ? 'Speaking — tap stop to interrupt.'
                        : 'Tap the mic and talk, or type on the right.'}
                </p>
                <div className="mt-1 flex items-center gap-1.5">
                  <Button size="sm" variant="primary" onClick={() => navigate('/assistant?listen=1')}>
                    <Mic size={13} /> Talk
                  </Button>
                  <Button size="sm" variant="soft" onClick={() => navigate('/assistant')}>
                    Type instead
                  </Button>
                </div>
              </div>
            </div>
          </Panel>

          <div className="grid grid-cols-3 gap-2">
            <Stat label="Conversations" value={conversations.length} hint="saved on device" />
            <Stat label="Agent tasks" value={tasks.length} hint={runningTask ? 'one running' : 'idle'} tone={runningTask ? 'plasma' : 'aqua'} />
            <Stat label="Unread" value={unread} hint="notifications" tone={unread ? 'coral' : 'mint'} />
          </div>

          <Panel className="p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Visual hub</h2>
              <Link to="/visual" className="flex items-center gap-1 text-[10px] text-aqua hover:underline">
                open <ArrowRight size={10} />
              </Link>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {[
                { icon: Image, title: 'Analyze', body: 'Read images & PDFs', to: '/visual' },
                { icon: Sparkles, title: 'Generate', body: 'Prompt to image', to: '/visual?tab=generate' },
                { icon: Terminal, title: 'Code', body: 'Sandboxed preview', to: '/visual?tab=code' },
              ].map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link
                    key={tile.title}
                    to={tile.to}
                    className="group rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 transition-colors hover:border-aqua/25"
                  >
                    <Icon size={15} className="text-aqua" />
                    <p className="mt-1.5 text-xs font-semibold text-ink">{tile.title}</p>
                    <p className="text-[10px] text-mute">{tile.body}</p>
                  </Link>
                );
              })}
            </div>
          </Panel>

          {recentMemoryActivity.length ? (
            <Panel className="p-3.5">
              <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Memory stream</h2>
              <ul className="space-y-1.5">
                {recentMemoryActivity.map((entry) => (
                  <li key={entry.id} className="flex items-start gap-2 text-[11px] text-mute">
                    <Database size={11} className="mt-0.5 shrink-0 text-aqua/70" />
                    <span className="line-clamp-1">{entry.message}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>

        {/* Right: conversation */}
        <div className="order-3 xl:sticky xl:top-[72px] xl:h-[calc(100dvh-88px)]">
          <ChatPanel className="h-[520px] xl:h-full" compact />
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          { icon: Radio, title: 'Live information', body: 'Clock + open weather data', to: '/live' },
          { icon: Zap, title: 'Autonomous agent', body: 'Plan → execute → verify', to: '/agent' },
          { icon: Clock3, title: 'History', body: 'Every conversation stays local', to: '/history' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.title}
              to={item.to}
              className="glass flex items-center gap-3 rounded-xl px-3.5 py-3 transition-colors hover:border-aqua/25"
            >
              <Icon size={17} className="text-aqua" />
              <div>
                <p className="text-xs font-semibold text-ink">{item.title}</p>
                <p className="text-[10px] text-mute">{item.body}</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
