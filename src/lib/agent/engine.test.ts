import { describe, expect, it } from 'vitest';
import { MAX_STEPS, makeTask, planTask, runTask } from './engine';
import type { AgentTask } from '../types';
import type { SkillContext } from '../skills/registry';

const baseCtx = {
  state: { memories: [], tasks: [], disabledSkills: [] },
  ai: async () => '',
  speak: () => {},
  openPanel: () => {},
  log: () => {},
  saveMemory: () => 'mem_1',
  addReminder: () => {},
  openUrl: () => true,
  clipboard: async () => true,
  share: async () => true,
  companion: async () => ({ ok: false, output: 'no companion' }),
  confirm: async () => true,
} as unknown as SkillContext;

function withAi(response: string): SkillContext {
  return { ...baseCtx, ai: async () => response };
}

function hooks(holder: { task: AgentTask }) {
  return {
    ctx: baseCtx,
    getTask: () => holder.task,
    updateTask: (_id: string, updater: (task: AgentTask) => AgentTask) => { holder.task = updater(holder.task); },
    setAvatar: () => {},
  };
}

describe('task planning', () => {
  it('keeps only skills that exist and caps the step count', async () => {
    const one = await planTask('clock', withAi(JSON.stringify({ title: 'T', steps: [{ title: 'clock', skill: 'system.time', args: {} }] })));
    expect(one.steps).toHaveLength(1);

    const many = await planTask('many', withAi(JSON.stringify({ title: 'M', steps: new Array(20).fill({ title: 'clock', skill: 'system.time', args: {} }) })));
    expect(many.steps.length).toBe(MAX_STEPS);

    await expect(planTask('unknown', withAi(JSON.stringify({ title: 'U', steps: [{ title: 'x', skill: 'does.not.exist', args: {} }] })))).rejects.toThrow();
  });

  it('rejects a plan with no runnable steps', async () => {
    await expect(planTask('nothing', withAi(JSON.stringify({ title: 'N', steps: [] })))).rejects.toThrow();
  });

  it('rejects non-JSON planner output', async () => {
    await expect(planTask('bad', withAi('I cannot do that'))).rejects.toThrow(/valid JSON/i);
  });

  it('builds a queued task from a plan', () => {
    const task = makeTask('do it', { title: 'Do it', steps: [{ title: 'clock', skillId: 'system.time', args: {} }] });
    expect(task.status).toBe('queued');
    expect(task.steps).toHaveLength(1);
    expect(task.steps[0].status).toBe('pending');
  });
});

describe('task execution', () => {
  it('executes a real skill and marks it verified', async () => {
    const holder = { task: makeTask('clock', { title: 'Clock', steps: [{ title: 'Read time', skillId: 'system.time', args: {} }] }) };
    await runTask(holder.task.id, hooks(holder));
    expect(holder.task.status).toBe('done');
    expect(holder.task.steps[0].status).toBe('done');
    expect(holder.task.steps[0].verified).toBe(true);
    expect(holder.task.steps[0].result).toMatch(/time/i);
  });

  it('stops and reports a failing skill', async () => {
    const holder = { task: makeTask('launch', { title: 'Launch', steps: [{ title: 'Open app', skillId: 'android.launch', args: { package: 'com.x' } }] }) };
    await runTask(holder.task.id, hooks(holder));
    expect(holder.task.status).toBe('failed');
    expect(holder.task.steps[0].status).toBe('failed');
    expect(holder.task.error).toBeTruthy();
  });

  it('does not execute a cancelled task', async () => {
    const created = makeTask('x', { title: 'X', steps: [{ title: 'Read time', skillId: 'system.time', args: {} }] });
    const holder = { task: { ...created, status: 'cancelled' as const } };
    await runTask(holder.task.id, hooks(holder));
    expect(holder.task.steps[0].status).toBe('pending');
  });
});
