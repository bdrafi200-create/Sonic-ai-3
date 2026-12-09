import { useMemo, useState } from 'react';
import { Play, ShieldAlert, Wrench } from 'lucide-react';
import { skills } from '../lib/skills/registry';
import type { SkillCategory, SkillDefinition, SkillResult } from '../lib/skills/types';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { useRuntime } from '../store/useRuntime';
import { useVault } from '../store/useVault';
import { Badge, Button, Field, Modal, Panel, Textarea } from '../components/ui/kit';
import { PageHeader } from '../components/AppShell';

const CATEGORY_LABEL: Record<SkillCategory, string> = {
  system: 'System',
  web: 'Web',
  memory: 'Memory',
  device: 'Device',
  vision: 'Vision',
  document: 'Documents',
  code: 'Code',
  productivity: 'Productivity',
  automation: 'Automation',
};

const EXAMPLES: Record<string, string> = {
  'time.now': 'local',
  calculator: '(128 * 4) + 36 / 2',
  'memory.remember': 'I prefer concise answers in Bengali.',
  'memory.search': 'preference',
  'web.search': 'Gemini API free tier limits',
  'web.open': 'https://ai.google.dev/gemini-api/docs',
  'clipboard.write': 'SONIC AI ULTIMATE',
  'clipboard.read': '',
  notify: 'Your agent task finished successfully.',
  'device.info': '',
  'code.run': 'const values = [3, 7, 12];\nreturn values.reduce((a, b) => a + b, 0);',
  speak: 'SONIC AI is online and ready.',
  'ai.summarize': 'Paste the text you want summarized here.',
  'ai.translate': 'আমি আজ খুব ব্যস্ত আছি।',
};

export default function SkillsPage() {
  const [selected, setSelected] = useState<SkillDefinition | null>(null);
  const [input, setInput] = useState('');
  const [result, setResult] = useState<SkillResult | null>(null);
  const [running, setRunning] = useState(false);
  const confirm = useConfirm();
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);
  const refreshVault = useVault((state) => state.refresh);

  const grouped = useMemo(() => {
    const map = new Map<SkillCategory, SkillDefinition[]>();
    for (const skill of skills) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    return [...map.entries()];
  }, []);

  const openSkill = (skill: SkillDefinition) => {
    setSelected(skill);
    setInput(EXAMPLES[skill.id] ?? '');
    setResult(null);
  };

  const run = async () => {
    if (!selected) return;
    setRunning(true);
    setResult(null);
    try {
      const outcome = await selected.run(input, {
        confirm,
        notify,
        log: (message, level) => log('skill', message, level),
        openUrl: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
        hasApiKey: async () => useVault.getState().hasKey,
      });
      setResult(outcome);
      log('skill', `${selected.name}: ${outcome.summary.slice(0, 120)}`, outcome.ok ? 'info' : 'warn');
    } catch (error) {
      setResult({ ok: false, summary: error instanceof Error ? error.message : 'The skill failed.', verified: false });
    } finally {
      setRunning(false);
      void refreshVault();
    }
  };

  return (
    <div>
      <PageHeader
        title="Skills"
        description="Every skill below is wired to real code in this app and declares exactly what it needs. Skills that cannot work on this platform say so instead of pretending."
        icon={<Wrench size={18} />}
        actions={<Badge tone="aqua">{skills.length} registered</Badge>}
      />

      <div className="grid gap-3 lg:grid-cols-2">
        {grouped.map(([category, list]) => (
          <Panel key={category} className="p-4">
            <h2 className="mb-2.5 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-mute">
              {CATEGORY_LABEL[category]}
            </h2>
            <ul className="space-y-2">
              {list.map((skill) => {
                const availability = skill.availability();
                return (
                  <li key={skill.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[13px] font-semibold text-ink">{skill.name}</p>
                          {skill.sensitive ? (
                            <Badge tone="coral">
                              <ShieldAlert size={9} /> confirms
                            </Badge>
                          ) : null}
                          {skill.agentInvocable ? <Badge tone="mute">agent</Badge> : <Badge tone="plasma">manual</Badge>}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-mute">{skill.description}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          <span className="font-mono text-[10px] text-aqua/80">{skill.id}</span>
                          {skill.permissions.length === 0 ? (
                            <span className="text-[10px] text-mute/60">no permissions</span>
                          ) : (
                            skill.permissions.map((permission) => (
                              <span key={permission} className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-mute">
                                {permission}
                              </span>
                            ))
                          )}
                        </div>
                        {!availability.ok && availability.reason ? (
                          <p className="mt-1.5 text-[10px] text-coral">{availability.reason}</p>
                        ) : null}
                      </div>
                      <Button size="sm" variant="soft" onClick={() => openSkill(skill)} disabled={!availability.ok}>
                        <Play size={11} /> Run
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? 'Run skill'}
        wide
        footer={
          <>
            <Button variant="ghost" onClick={() => setSelected(null)}>
              Close
            </Button>
            <Button variant="primary" onClick={() => void run()} disabled={running}>
              {running ? 'Running…' : 'Run skill'}
            </Button>
          </>
        }
      >
        {selected ? (
          <div className="space-y-3 text-left">
            <p className="text-xs leading-relaxed text-mute">{selected.description}</p>
            <Field label="Input" hint={selected.sensitive ? 'This skill asks for confirmation before it acts.' : undefined}>
              <Textarea rows={4} value={input} onChange={(event) => setInput(event.target.value)} placeholder="Input for this skill…" />
            </Field>
            {result ? (
              <div
                className={`rounded-xl border p-3 text-xs leading-relaxed ${
                  result.ok ? 'border-mint/25 bg-mint/[0.06] text-ink' : 'border-coral/25 bg-coral/[0.06] text-ink'
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5">
                  <Badge tone={result.ok ? 'mint' : 'coral'}>{result.ok ? 'completed' : 'failed'}</Badge>
                  <Badge tone={result.verified ? 'aqua' : 'mute'}>{result.verified ? 'verified' : 'unverified'}</Badge>
                </div>
                <p className="whitespace-pre-wrap">{result.summary}</p>
                {result.detail ? <p className="mt-1.5 text-[11px] text-mute">{result.detail}</p> : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
