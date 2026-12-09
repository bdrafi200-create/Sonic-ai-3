import { useApp } from '../lib/store';
import { useSonic } from '../lib/sonicApi';
import type { AvatarState, PanelId } from '../lib/types';
import Avatar3D from './Avatar3D';
import { Badge, Button, Icon, Progress } from './ui';

const NODES: { id: PanelId; label: string; icon: string; color: string; ring: string }[] = [
  { id: 'memory', label: 'Memory', icon: 'memory', color: 'text-cyan-300', ring: 'from-cyan-400/70' },
  { id: 'skills', label: 'Skills', icon: 'skills', color: 'text-emerald-300', ring: 'from-emerald-400/70' },
  { id: 'character', label: 'Character', icon: 'character', color: 'text-rose-300', ring: 'from-rose-400/70' },
  { id: 'settings', label: 'Settings', icon: 'settings', color: 'text-slate-300', ring: 'from-slate-400/60' },
];

const STATE_LABEL: Record<AvatarState, string> = {
  idle: 'System ready', listening: 'Listening', processing: 'Processing', thinking: 'Thinking',
  speaking: 'Speaking', executing: 'Executing', success: 'Done', error: 'Needs attention',
  offline: 'Offline', resting: 'Resting',
};

export default function CenterStage({ onOpen, onPrompt }: { onOpen: (panel: PanelId) => void; onPrompt: (text: string) => void }) {
  const { state } = useApp();
  const { voice } = useSonic();
  const activeTask = state.tasks.find((t) => t.status === 'running' || t.status === 'paused' || t.status === 'planning');
  const lastTask = activeTask ?? state.tasks[0];
  const doneSteps = lastTask ? lastTask.steps.filter((s) => s.status === 'done').length : 0;
  const progress = lastTask && lastTask.steps.length ? (doneSteps / lastTask.steps.length) * 100 : 0;

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="glass relative min-h-0 flex-1 overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative grid gap-3 p-3 md:grid-cols-[178px_1fr] md:items-stretch">
          <div className="order-2 grid grid-cols-2 gap-2 md:order-1 md:grid-cols-1 md:content-center">
            {NODES.map((node) => (
              <button
                key={node.label}
                type="button"
                onClick={() => onOpen(node.id)}
                className="group flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-2.5 py-2 text-left transition hover:border-cyan-400/30 hover:bg-white/[0.05]"
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-black/30 ${node.color}`}>
                  <Icon name={node.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-200">{node.label}</span>
                  <span className="block text-[9.5px] uppercase tracking-wider text-slate-500">
                    {node.id === 'memory' ? `${state.memories.length} entries` : node.id === 'skills' ? 'modules ready' : node.id === 'character' ? state.settings.personality : state.settings.perfMode}
                  </span>
                </span>
                <span className={`hidden h-px w-6 bg-gradient-to-r ${node.ring} to-transparent md:block`} />
              </button>
            ))}
          </div>

          <div className="order-1 flex min-h-[300px] flex-col rounded-2xl border border-white/[0.06] bg-[#03070f]/60 md:order-2 md:min-h-[360px]">
            <div className="relative min-h-0 flex-1">
              <Avatar3D
                state={state.avatar}
                mood={state.mood}
                expressiveness={state.settings.expressiveness}
                perfMode={state.settings.perfMode}
              />
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-3 py-2">
              <div className="flex items-center gap-2">
                <Badge tone={state.avatar === 'error' ? 'error' : state.avatar === 'success' ? 'ok' : voice.listening ? 'ok' : 'info'} dot>{STATE_LABEL[state.avatar]}</Badge>
                <span className="hidden text-[10px] uppercase tracking-[0.18em] text-slate-500 sm:inline">Holographic core</span>
              </div>
              <span className="font-mono text-[10px] text-slate-500">{state.settings.perfMode} quality</span>
            </div>
          </div>
        </div>
      </div>

      <div className="glass px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="cpu" className="h-3.5 w-3.5 text-cyan-300/80" />
            <p className="label">Agent execution</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => onOpen('agents')}>Open agents</Button>
        </div>
        {lastTask ? (
          <div className="mt-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-[12px] text-slate-200">{lastTask.title}</p>
              <Badge tone={lastTask.status === 'done' ? 'ok' : lastTask.status === 'failed' ? 'error' : lastTask.status === 'cancelled' ? 'muted' : 'info'}>
                {lastTask.status}
              </Badge>
            </div>
            <Progress value={progress} tone={lastTask.status === 'failed' ? 'rose' : lastTask.status === 'done' ? 'emerald' : 'cyan'} />
            <p className="text-[10px] text-slate-500">{doneSteps}/{lastTask.steps.length} steps · {lastTask.steps.filter((s) => s.verified).length} verified</p>
          </div>
        ) : (
          <p className="mt-1 text-[11px] text-slate-500">No tasks yet — ask SONIC to plan one, or create it in Agents.</p>
        )}
      </div>

      <div className="glass relative overflow-hidden p-3">
        <div className="grid gap-3 sm:grid-cols-[132px_1fr] sm:items-center">
          <div className="relative mx-auto h-[96px] w-[120px]">
            <div className="absolute inset-0 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.04]" />
            <div className="absolute inset-2 rotate-[-18deg] rounded-lg border border-cyan-400/25 bg-gradient-to-br from-cyan-400/10 to-transparent" />
            <div className="absolute inset-4 rotate-[10deg] rounded-md border border-sky-400/20 bg-gradient-to-tr from-sky-500/10 to-transparent" />
            <div className="grid-bg absolute inset-3 opacity-60" />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-slate-100">Visual Hub</p>
              <Badge tone="info">studio</Badge>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">Analyze an image, capture the screen, or draft a page in the sandboxed preview.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Button size="sm" variant="subtle" onClick={() => onOpen('visual')}><Icon name="image" className="h-3 w-3" />Open Visual Hub</Button>
              <Button size="sm" variant="ghost" onClick={() => onPrompt('Create a landing page for my project with a hero, features and a contact form')}><Icon name="code" className="h-3 w-3" />Draft a page</Button>
              <Button size="sm" variant="ghost" onClick={() => onOpen('documents')}><Icon name="doc" className="h-3 w-3" />Read a document</Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
