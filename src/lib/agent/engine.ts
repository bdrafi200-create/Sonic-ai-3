import type { AgentStep, AgentTask, AvatarState } from '../types';
import { newId } from '../util';
import { skillById, skillCatalog, type SkillContext, type SkillResult } from '../skills/registry';

export const MAX_STEPS = 8;
export const STEP_TIMEOUT_MS = 45_000;
export const MAX_TASK_MS = 180_000;

export interface PlanStep {
  title: string;
  skillId: string;
  args: Record<string, unknown>;
}

export interface Plan {
  title: string;
  steps: PlanStep[];
}

function stripFences(text: string): string {
  return text.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/i, '').trim();
}

export async function planTask(request: string, ctx: SkillContext): Promise<Plan> {
  const raw = await ctx.ai(
    `Request: ${request}\n\nAvailable skills:\n${skillCatalog()}`,
    {
      json: true,
      system: [
        'You are the SONIC AI task planner.',
        'Reply with JSON only — no prose, no markdown fences.',
        'Schema: {"title": string, "steps": [{"title": string, "skill": string, "args": object}]}',
        `Use only the skills listed. At most ${MAX_STEPS} steps, fewest possible.`,
        'Every step must be executable right now with the given skills; never invent data, never promise a platform action that is not listed.',
        'If the request needs information you do not have, include a step that fetches it with a listed skill.',
      ].join(' '),
    },
  );

  let parsed: { title?: string; steps?: { title?: string; skill?: string; skillId?: string; args?: unknown }[] };
  try {
    parsed = JSON.parse(stripFences(raw));
  } catch {
    throw new Error('The planner did not return valid JSON. Try rephrasing the request.');
  }

  const steps: PlanStep[] = (parsed.steps ?? [])
    .map((s) => ({
      title: String(s.title ?? 'Step').slice(0, 120),
      skillId: String(s.skill ?? s.skillId ?? ''),
      args: (typeof s.args === 'object' && s.args ? s.args : {}) as Record<string, unknown>,
    }))
    .filter((s) => Boolean(skillById(s.skillId)))
    .slice(0, MAX_STEPS);

  if (!steps.length) {
    throw new Error('The planner produced no runnable steps with the available skills.');
  }

  return { title: String(parsed.title ?? request).slice(0, 120), steps };
}

export function makeTask(request: string, plan: Plan): AgentTask {
  const now = Date.now();
  const steps: AgentStep[] = plan.steps.map((s) => ({
    id: newId('step'),
    title: s.title,
    skillId: s.skillId,
    args: s.args,
    status: 'pending',
  }));
  return {
    id: newId('task'),
    title: plan.title,
    request,
    status: 'queued',
    priority: 5,
    steps,
    createdAt: now,
    updatedAt: now,
    log: [{ at: now, level: 'info', text: `Planned ${steps.length} step(s).` }],
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Step timed out after ${Math.round(ms / 1000)}s.`)), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (err) => { clearTimeout(timer); reject(err); },
    );
  });
}

export interface TaskHooks {
  ctx: SkillContext;
  getTask: (id: string) => AgentTask | undefined;
  updateTask: (id: string, updater: (task: AgentTask) => AgentTask) => void;
  setAvatar: (state: AvatarState) => void;
}

function withLog(task: AgentTask, level: 'info' | 'warn' | 'error', text: string): AgentTask {
  return { ...task, log: [...task.log, { at: Date.now(), level, text }].slice(-80), updatedAt: Date.now() };
}

export async function runTask(id: string, hooks: TaskHooks): Promise<void> {
  const startedAt = Date.now();
  const initial = hooks.getTask(id);
  if (!initial) return;
  if (initial.status === 'cancelled' || initial.status === 'paused' || initial.status === 'done') return;

  hooks.updateTask(id, (task) => withLog({ ...task, status: 'running', error: undefined }, 'info', 'Execution started.'));
  hooks.setAvatar('executing');

  for (let index = 0; index < initial.steps.length; index += 1) {
    const current = hooks.getTask(id);
    if (!current) return;
    if (current.status === 'cancelled' || current.status === 'paused') {
      hooks.setAvatar('idle');
      return;
    }
    if (Date.now() - startedAt > MAX_TASK_MS) {
      hooks.updateTask(id, (task) => withLog({ ...task, status: 'failed', error: 'Task exceeded the 3 minute safety limit.' }, 'error', 'Stopped: time limit reached.'));
      hooks.setAvatar('error');
      return;
    }

    const step = current.steps[index];
    if (!step || step.status === 'done') continue;

    hooks.updateTask(id, (task) => ({
      ...task,
      steps: task.steps.map((s, i) => (i === index ? { ...s, status: 'running', startedAt: Date.now() } : s)),
    }));

    const skill = skillById(step.skillId);
    if (!skill) {
      hooks.updateTask(id, (task) => ({
        ...withLog(task, 'error', `Unknown skill "${step.skillId}".`),
        status: 'failed',
        error: `Skill "${step.skillId}" is not registered.`,
        steps: task.steps.map((s, i) => (i === index ? { ...s, status: 'failed', error: 'Skill not available.' } : s)),
      }));
      hooks.setAvatar('error');
      return;
    }

    if (skill.sensitive) {
      const approved = await hooks.ctx.confirm(`Approve a sensitive action for "${current.title}"?\n\n${step.title}`);
      if (!approved) {
        hooks.updateTask(id, (task) => withLog({
          ...task,
          status: 'cancelled',
          steps: task.steps.map((s, i) => (i === index ? { ...s, status: 'skipped', error: 'Not approved.' } : s)),
        }, 'warn', `Step "${step.title}" was not approved. Task stopped.`));
        hooks.setAvatar('idle');
        return;
      }
    }

    let result: SkillResult;
    try {
      result = await withTimeout(skill.run(step.args, hooks.ctx), STEP_TIMEOUT_MS);
    } catch (err) {
      result = { ok: false, output: '', verified: false, error: err instanceof Error ? err.message : String(err) };
    }

    if (!result.ok) {
      hooks.updateTask(id, (task) => withLog({
        ...task,
        status: 'failed',
        error: result.error ?? 'Step failed.',
        steps: task.steps.map((s, i) => (i === index
          ? { ...s, status: 'failed', error: result.error, result: result.output, endedAt: Date.now(), verified: false }
          : s)),
      }, 'error', `Step "${step.title}" failed: ${result.error ?? 'unknown error'}`));
      hooks.setAvatar('error');
      return;
    }

    hooks.updateTask(id, (task) => withLog({
      ...task,
      steps: task.steps.map((s, i) => (i === index
        ? { ...s, status: 'done', result: result.output, endedAt: Date.now(), verified: result.verified }
        : s)),
    }, result.verified ? 'info' : 'warn', `Step "${step.title}" ${result.verified ? 'completed and verified' : 'completed (not independently verified)'}.`));
  }

  hooks.updateTask(id, (task) => withLog({ ...task, status: 'done' }, 'info', 'All steps finished.'));
  hooks.setAvatar('idle');
}
