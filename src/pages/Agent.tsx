import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Circle,
  CircleDashed,
  ListChecks,
  Play,
  ShieldAlert,
  Square,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { AgentStep, AgentTask } from '../types';
import { planGoal } from '../lib/ai/brain';
import { skillCatalogForPlanner } from '../lib/skills/registry';
import { executeTask, taskFromPlan } from '../lib/agent/runner';
import { useSettings } from '../store/useSettings';
import { useRuntime } from '../store/useRuntime';
import { useVault } from '../store/useVault';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { timeAgo } from '../lib/format';
import { Badge, Button, EmptyState, Panel, ProgressBar, Textarea } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

const STATUS_TONE: Record<AgentTask['status'], 'aqua' | 'mint' | 'plasma' | 'coral' | 'mute'> = {
  queued: 'mute',
  running: 'aqua',
  'awaiting-approval': 'plasma',
  done: 'mint',
  failed: 'coral',
  cancelled: 'mute',
};

function StepIcon({ step }: { step: AgentStep }) {
  if (step.status === 'done') return <CheckCircle2 size={15} className="text-mint" />;
  if (step.status === 'failed') return <XCircle size={15} className="text-coral" />;
  if (step.status === 'running') return <CircleDashed size={15} className="animate-spin text-aqua" />;
  if (step.status === 'skipped') return <AlertTriangle size={15} className="text-plasma" />;
  return <Circle size={15} className="text-mute/50" />;
}

export default function AgentPage() {
  const [goal, setGoal] = useState('');
  const [planning, setPlanning] = useState(false);
  const [planNote, setPlanNote] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const cancelledRef = useRef(false);

  const tasks = useRuntime((state) => state.tasks);
  const upsertTask = useRuntime((state) => state.upsertTask);
  const removeTask = useRuntime((state) => state.removeTask);
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);
  const settings = useSettings();
  const hasKey = useVault((state) => state.hasKey);
  const confirm = useConfirm();

  const selected = tasks.find((task) => task.id === selectedId) ?? tasks[0] ?? null;
  const completed = selected ? selected.steps.filter((step) => step.status === 'done' || step.status === 'failed' || step.status === 'skipped').length : 0;
  const progress = selected && selected.steps.length ? (completed / selected.steps.length) * 100 : 0;

  const plan = async () => {
    if (!goal.trim()) return;
    setPlanning(true);
    setPlanNote(null);
    try {
      const draft = await planGoal(goal.trim(), settings, skillCatalogForPlanner());
      const task = taskFromPlan(goal.trim(), draft);
      upsertTask(task);
      setSelectedId(task.id);
      setGoal('');
      setPlanNote(
        draft.source === 'ai'
          ? 'Plan drafted by Gemini. Review the steps, then run — sensitive steps will ask for approval.'
          : 'Offline plan: no key configured, so this plan was matched from keywords. Add a key for model-based planning.',
      );
      log('agent', `Planned a task with ${task.steps.length} step(s) (${draft.source})`);
    } catch (error) {
      notify('Planning failed', error instanceof Error ? error.message : 'Unknown error', 'error');
    } finally {
      setPlanning(false);
    }
  };

  const run = async (task: AgentTask) => {
    cancelledRef.current = false;
    setRunningId(task.id);
    setSelectedId(task.id);
    try {
      await executeTask(task, {
        confirm,
        notify,
        log: (message, level) => log('agent', message, level),
        openUrl: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
        update: upsertTask,
        isCancelled: () => cancelledRef.current,
        allowSensitive: settings.confirmSensitive,
      });
    } finally {
      setRunningId(null);
    }
  };

  const stop = () => {
    cancelledRef.current = true;
    log('agent', 'Cancellation requested', 'warn');
  };

  return (
    <div>
      <PageHeader
        title="Autonomous Agent"
        description="Plans with the model, executes only real local tools, verifies each result and reports honestly. Sensitive steps always ask first."
        icon={<Bot size={18} />}
        actions={
          <>
            <Badge tone={hasKey ? 'mint' : 'plasma'}>{hasKey ? 'model planning' : 'offline planning'}</Badge>
            <Badge tone="aqua">{tasks.length} tasks</Badge>
          </>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        <div className="space-y-3">
          <Panel className="p-4">
            <h2 className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">New task</h2>
            <Textarea
              rows={3}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              placeholder="e.g. Search the web for the Gemini free tier limits, then save the key numbers to memory."
              aria-label="Agent goal"
            />
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={() => void plan()} disabled={planning || !goal.trim()}>
                <ListChecks size={14} /> {planning ? 'Planning…' : 'Create plan'}
              </Button>
              <span className="text-[10px] text-mute/70">Nothing runs until you press Run.</span>
            </div>
            {planNote ? <p className="mt-2 rounded-lg border border-aqua/15 bg-aqua/[0.05] px-2.5 py-1.5 text-[11px] leading-relaxed text-mute">{planNote}</p> : null}
          </Panel>

          {selected ? (
            <Panel className="p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={STATUS_TONE[selected.status]}>{selected.status}</Badge>
                    {selected.demo ? <Badge tone="plasma">offline plan</Badge> : <Badge tone="aqua">model plan</Badge>}
                    <span className="text-[10px] text-mute/60">{timeAgo(selected.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-ink">{selected.goal}</p>
                  {selected.summary ? <p className="mt-1 text-[11px] text-mute">{selected.summary}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  {runningId === selected.id ? (
                    <Button variant="danger" size="sm" onClick={stop}>
                      <Square size={11} /> Stop
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => void run(selected)}
                      disabled={Boolean(runningId) || selected.status === 'running'}
                    >
                      <Play size={11} /> Run
                    </Button>
                  )}
                </div>
              </div>

              <ProgressBar value={progress} tone={selected.status === 'failed' ? 'coral' : 'aqua'} />
              <p className="mt-1.5 text-[10px] text-mute">
                {completed}/{selected.steps.length} steps reached a verdict · each step is verified by its own skill
              </p>

              <ul className="mt-3 space-y-2">
                {selected.steps.map((step, index) => (
                  <li key={step.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
                    <div className="flex items-start gap-2">
                      <span className="mt-0.5"><StepIcon step={step} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[10px] text-mute/60">{String(index + 1).padStart(2, '0')}</span>
                          <p className="text-xs font-medium text-ink">{step.title}</p>
                          {step.sensitive ? (
                            <Badge tone="coral">
                              <ShieldAlert size={9} /> approval
                            </Badge>
                          ) : null}
                          {step.verified ? <Badge tone="mint">verified</Badge> : null}
                          {step.attempts > 1 ? <span className="text-[10px] text-plasma">{step.attempts} attempts</span> : null}
                        </div>
                        <p className="mt-1 font-mono text-[10px] text-aqua/70">{step.skillId ?? 'reasoning-only'}</p>
                        {step.result ? <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-mute">{step.result}</p> : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex items-center justify-between">
                <Link to="/developer" className="text-[10px] text-aqua hover:underline">
                  Execution log in Developer Studio
                </Link>
                <Button variant="ghost" size="sm" onClick={() => removeTask(selected.id)}>
                  <Trash2 size={12} /> Remove task
                </Button>
              </div>
            </Panel>
          ) : (
            <Panel>
              <EmptyState
                icon={<Bot size={26} />}
                title="No agent tasks yet"
                hint="Describe a goal. The planner picks only from the tools that exist, and every step reports what actually happened."
              />
            </Panel>
          )}
        </div>

        <Panel className="p-4">
          <h2 className="mb-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">Task queue & history</h2>
          {tasks.length === 0 ? (
            <p className="py-6 text-center text-[11px] text-mute">Planned tasks appear here, newest first.</p>
          ) : (
            <ul className="space-y-1.5">
              {tasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(task.id)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      selected?.id === task.id ? 'border-aqua/30 bg-aqua/[0.06]' : 'border-white/[0.06] bg-white/[0.02] hover:border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={STATUS_TONE[task.status]}>{task.status}</Badge>
                      <span className="text-[10px] text-mute/60">{timeAgo(task.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-ink/85">{task.goal}</p>
                    <p className="mt-1 text-[10px] text-mute">
                      {task.steps.filter((step) => step.status === 'done').length}/{task.steps.length} done
                      {task.summary ? ` · ${task.summary}` : ''}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
