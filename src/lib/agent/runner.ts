import type { AgentStep, AgentTask } from '../../types';
import { newId } from '../db';
import { hasApiKey } from '../security/vault';
import { getSkill } from '../skills/registry';
import type { SkillContext, SkillResult } from '../skills/types';
import type { PlanDraft } from '../ai/brain';

export interface AgentDeps {
  confirm: (message: string) => Promise<boolean>;
  notify: (title: string, body: string, level?: 'info' | 'success' | 'warn' | 'error') => void;
  log: (message: string, level?: 'info' | 'warn' | 'error') => void;
  openUrl: (url: string) => void;
  update: (task: AgentTask) => void;
  isCancelled: () => boolean;
  allowSensitive: boolean;
}

const MAX_ATTEMPTS = 2;
const STEP_TIMEOUT_MS = 30_000;

export function taskFromPlan(goal: string, plan: PlanDraft): AgentTask {
  const steps: AgentStep[] = plan.steps.map((step) => ({
    id: newId('step'),
    title: step.title,
    skillId: step.skillId,
    input: step.input,
    status: 'pending',
    attempts: 0,
    sensitive: step.sensitive,
  }));
  return {
    id: newId('task'),
    goal,
    status: 'queued',
    steps,
    createdAt: Date.now(),
    demo: plan.source === 'offline',
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Step timed out after ${Math.round(ms / 1000)}s.`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function replaceStep(steps: AgentStep[], index: number, step: AgentStep): AgentStep[] {
  return steps.map((candidate, position) => (position === index ? step : candidate));
}

export async function executeTask(task: AgentTask, deps: AgentDeps): Promise<AgentTask> {
  let current: AgentTask = { ...task, status: 'running' };
  deps.update(current);
  deps.log(`Agent started: ${task.goal}`, 'info');

  const ctx: SkillContext = {
    confirm: deps.confirm,
    notify: deps.notify,
    log: deps.log,
    openUrl: deps.openUrl,
    hasApiKey: () => hasApiKey(),
  };

  for (let index = 0; index < current.steps.length; index += 1) {
    if (deps.isCancelled()) {
      current = { ...current, status: 'cancelled', finishedAt: Date.now(), summary: 'Cancelled before completion.' };
      deps.update(current);
      return current;
    }

    const step = current.steps[index];
    let running: AgentStep = { ...step, status: 'running' };
    current = { ...current, steps: replaceStep(current.steps, index, running) };
    deps.update(current);

    if (!step.skillId) {
      const skipped: AgentStep = {
        ...running,
        status: 'skipped',
        result: 'This step needs reasoning in the chat — no local tool can run it.',
        verified: false,
      };
      current = { ...current, steps: replaceStep(current.steps, index, skipped) };
      deps.update(current);
      continue;
    }

    const skill = getSkill(step.skillId);
    if (step.sensitive && !deps.allowSensitive) {
      const skipped: AgentStep = {
        ...running,
        status: 'skipped',
        result: 'Skipped: this step needs approval, and confirmations are disabled in Settings → Privacy.',
        verified: false,
      };
      current = { ...current, steps: replaceStep(current.steps, index, skipped) };
      deps.update(current);
      continue;
    }
    if (!skill) {
      const failed: AgentStep = { ...running, status: 'failed', result: `Unknown skill “${step.skillId}”.`, verified: false };
      current = { ...current, steps: replaceStep(current.steps, index, failed) };
      deps.update(current);
      continue;
    }

    let outcome: SkillResult | null = null;
    let lastError = '';
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      running = { ...running, attempts: attempt };
      current = { ...current, steps: replaceStep(current.steps, index, running) };
      deps.update(current);
      try {
        const result = await withTimeout(skill.run(step.input, ctx), STEP_TIMEOUT_MS);
        if (result.ok) {
          outcome = result;
          break;
        }
        lastError = result.summary;
        if (result.verified && /declin/i.test(result.summary)) break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : 'Unknown error';
      }
    }

    const finished: AgentStep = outcome
      ? {
          ...running,
          status: 'done',
          result: outcome.summary,
          verified: outcome.verified,
        }
      : { ...running, status: 'failed', result: lastError || 'The step did not succeed.', verified: false };

    current = { ...current, steps: replaceStep(current.steps, index, finished) };
    deps.update(current);
    if (finished.status === 'failed') {
      deps.log(`Agent step failed: ${finished.title} — ${finished.result}`, 'error');
    }
  }

  const failed = current.steps.filter((step) => step.status === 'failed');
  const done = current.steps.filter((step) => step.status === 'done');
  const verified = current.steps.filter((step) => step.status === 'done' && step.verified);
  const skipped = current.steps.filter((step) => step.status === 'skipped');

  const summaryParts = [`${done.length}/${current.steps.length} steps completed`, `${verified.length} verified`];
  if (skipped.length) summaryParts.push(`${skipped.length} skipped`);
  if (failed.length) summaryParts.push(`${failed.length} failed`);
  const summary = summaryParts.join(' · ');

  const accomplished = done.length > 0 && failed.length === 0;
  current = {
    ...current,
    status: accomplished ? 'done' : 'failed',
    finishedAt: Date.now(),
    summary,
  };
  deps.update(current);
  deps.log(`Agent finished: ${summary}`, failed.length ? 'warn' : 'info');
  deps.notify('Agent finished', `${task.goal.slice(0, 80)} — ${summary}`, failed.length ? 'warn' : 'success');
  return current;
}
