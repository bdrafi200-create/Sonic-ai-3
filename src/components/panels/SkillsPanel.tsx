import { useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { SKILLS, type SkillCategory } from '../../lib/skills/registry';
import { Badge, Button, Icon } from '../ui';

const CATEGORY_LABEL: Record<SkillCategory, string> = {
  system: 'System', web: 'Web', memory: 'Memory', file: 'Files', creative: 'Creative',
  developer: 'Developer', device: 'Device', pc: 'PC companion', android: 'Android',
};

const RUNNABLE: Record<string, Record<string, unknown>> = {
  'system.time': {},
  'device.status': {},
  'system.news': { limit: 3 },
};

export default function SkillsPanel() {
  const { state, set } = useApp();
  const { runSkill, toast } = useSonic();
  const [running, setRunning] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, string>>({});

  const toggle = (id: string) => {
    set((prev) => ({
      ...prev,
      disabledSkills: prev.disabledSkills.includes(id)
        ? prev.disabledSkills.filter((s) => s !== id)
        : [...prev.disabledSkills, id],
    }));
  };

  const run = async (id: string) => {
    setRunning(id);
    const result = await runSkill(id, RUNNABLE[id] ?? {});
    setRunning(null);
    setResults((prev) => ({ ...prev, [id]: result.ok ? result.output : (result.error ?? 'Failed') }));
    toast(result.ok ? `${id} ran` : `${id} failed`, result.ok ? 'ok' : 'error');
  };

  const groups = Object.keys(CATEGORY_LABEL) as SkillCategory[];

  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-400">
        Skills are the only actions the agent can execute. Each one declares its input, output, permission and platform. Android and PC skills need their native builds — the browser reports that honestly instead of pretending.
      </p>
      {groups.map((category) => {
        const items = SKILLS.filter((s) => s.category === category);
        if (!items.length) return null;
        return (
          <section key={category} className="space-y-2">
            <h3 className="label">{CATEGORY_LABEL[category]}</h3>
            <ul className="space-y-2">
              {items.map((skill) => {
                const enabled = !state.disabledSkills.includes(skill.id);
                const webReady = skill.platforms.includes('web');
                return (
                  <li key={skill.id} className={`glass-soft p-3 transition ${enabled ? '' : 'opacity-60'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-medium text-slate-100">{skill.name}</p>
                          <Badge tone={webReady ? 'ok' : 'warn'}>{webReady ? 'web' : skill.platforms.join('/')}</Badge>
                          {skill.sensitive && <Badge tone="error">sensitive</Badge>}
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-500">{skill.id}</p>
                        <p className="mt-1 text-[12px] leading-relaxed text-slate-400">{skill.description}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] text-slate-500">
                          <span className="rounded border border-white/10 px-1.5 py-0.5">in {skill.input}</span>
                          <span className="rounded border border-white/10 px-1.5 py-0.5">out {skill.output}</span>
                          <span className="rounded border border-white/10 px-1.5 py-0.5">perm {skill.permission}</span>
                        </div>
                        {results[skill.id] && (
                          <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-white/10 bg-black/40 p-2 text-[11px] text-slate-300">{results[skill.id]}</pre>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`${enabled ? 'Disable' : 'Enable'} ${skill.name}`}
                          onClick={() => toggle(skill.id)}
                          className={`relative h-5 w-9 rounded-full border transition ${enabled ? 'border-cyan-400/60 bg-cyan-400/30' : 'border-white/15 bg-white/5'}`}
                        >
                          <span className="absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-all" style={{ left: enabled ? 18 : 3 }} />
                        </button>
                        {RUNNABLE[skill.id] !== undefined && (
                          <Button size="sm" variant="subtle" onClick={() => void run(skill.id)} disabled={running === skill.id || !enabled}>
                            <Icon name="play" className="h-3 w-3" />{running === skill.id ? 'Running' : 'Test'}
                          </Button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
