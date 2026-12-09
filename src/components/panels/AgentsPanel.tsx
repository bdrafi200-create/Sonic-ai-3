import { useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { MAX_STEPS } from '../../lib/agent/engine';
import { formatRelative } from '../../lib/util';
import type { AgentTask } from '../../lib/types';
import { Badge, Button, Empty, Icon, Progress, Textarea } from '../ui';

const STATUS_TONE: Record<AgentTask['status'], 'ok' | 'warn' | 'error' | 'info' | 'muted'> = {
  queued: 'muted', planning: 'info', awaiting_approval: 'warn', running: 'info',
  paused: 'warn', done: 'ok', failed: 'error', cancelled: 'muted',
};

export default function AgentsPanel() {
  const { state, set } = useApp();
  const { planAndRun, runTask, toast, busy } = useSonic();
  const [request, setRequest] = useState('');
  const [openLogs, setOpenLogs] = useState<Record<string, boolean>>({});

  const create = async () => {
    const text = request.trim();
    if (!text) return;
    setRequest('');
    await planAndRun(text);
  };

  const cancel = (task: AgentTask) => {
    set((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, status: 'cancelled' } : t)) }));
    toast('Task cancelled', 'info');
  };

  return (
    <div className="space-y-4">
      <div className="glass-soft p-3">
        <p className="label mb-2">New task</p>
        <Textarea
          rows={2}
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          placeholder="e.g. Check the weather in Dhaka and save it to memory"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-slate-500">Planned with your AI model, executed step by step, max {MAX_STEPS} steps · 3 minute limit · every step logged.</p>
          <Button variant="primary" size="sm" onClick={() => void create()} disabled={busy || !request.trim() || !state.keys.length}>
            <Icon name="play" className="h-3.5 w-3.5" />{busy ? 'Planning…' : 'Plan & run'}
          </Button>
        </div>
        {!state.keys.length && <p className="mt-1 text-[11px] text-amber-300">Task planning needs an AI key. Add one in API Keys.</p>}
      </div>

      {state.tasks.length === 0 ? (
        <Empty icon="cpu" title="No tasks yet">Create one above. SONIC plans the steps, asks before sensitive actions and verifies each result.</Empty>
      ) : (
        <ul className="space-y-2">
          {state.tasks.map((task) => {
            const done = task.steps.filter((s) => s.status === 'done').length;
            const verified = task.steps.filter((s) => s.verified).length;
            const running = task.status === 'running';
            return (
              <li key={task.id} className="glass-soft p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-medium text-slate-100">{task.title}</p>
                      <Badge tone={STATUS_TONE[task.status]} dot>{task.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">{task.request}</p>
                    <p className="mt-0.5 text-[10px] text-slate-600">{task.id} · created {formatRelative(task.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-1">
                    {(task.status === 'queued' || task.status === 'paused' || task.status === 'failed') && (
                      <Button size="sm" variant="subtle" onClick={() => void runTask(task.id)}><Icon name="play" className="h-3 w-3" />{task.status === 'paused' ? 'Resume' : 'Run'}</Button>
                    )}
                    {running && (
                      <Button size="sm" variant="subtle" onClick={() => set((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === task.id ? { ...t, status: 'paused' } : t)) }))}>
                        <Icon name="pause" className="h-3 w-3" />Pause
                      </Button>
                    )}
                    {['running', 'paused', 'queued', 'planning'].includes(task.status) && (
                      <Button size="sm" variant="danger" onClick={() => cancel(task)}><Icon name="stop" className="h-3 w-3" />Cancel</Button>
                    )}
                  </div>
                </div>

                <div className="mt-2 space-y-1.5">
                  <Progress value={task.steps.length ? (done / task.steps.length) * 100 : 0} tone={task.status === 'failed' ? 'rose' : task.status === 'done' ? 'emerald' : 'cyan'} />
                  <p className="text-[10px] text-slate-500">{done}/{task.steps.length} steps · {verified} verified{task.error ? ` · ${task.error}` : ''}</p>
                </div>

                <ol className="mt-2 space-y-1">
                  {task.steps.map((step, index) => (
                    <li key={step.id} className="flex items-start gap-2 rounded-lg border border-white/[0.05] bg-black/20 px-2 py-1.5">
                      <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] ${step.status === 'done' ? 'bg-emerald-400/20 text-emerald-300' : step.status === 'failed' ? 'bg-rose-400/20 text-rose-300' : step.status === 'running' ? 'bg-cyan-400/20 text-cyan-300' : 'bg-white/10 text-slate-400'}`}>
                        {step.status === 'done' ? '✓' : step.status === 'failed' ? '!' : index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] text-slate-200">{step.title}</p>
                        <p className="font-mono text-[10px] text-slate-500">{step.skillId} · {step.status}{step.verified ? ' · verified' : ''}</p>
                        {step.result && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-[11px] text-slate-400">{step.result}</p>}
                        {step.error && <p className="mt-0.5 text-[11px] text-rose-300">{step.error}</p>}
                      </div>
                    </li>
                  ))}
                </ol>

                <button
                  type="button"
                  onClick={() => setOpenLogs((prev) => ({ ...prev, [task.id]: !prev[task.id] }))}
                  className="mt-2 flex items-center gap-1 text-[10px] uppercase tracking-wider text-slate-500 hover:text-slate-300"
                >
                  <Icon name="chevron" className={`h-3 w-3 transition ${openLogs[task.id] ? 'rotate-90' : ''}`} />Execution log ({task.log.length})
                </button>
                {openLogs[task.id] && (
                  <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-black/40 p-2 text-[10.5px] text-slate-400">
                    {task.log.map((l) => `${new Date(l.at).toLocaleTimeString()} [${l.level}] ${l.text}`).join('\n')}
                  </pre>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
