import { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, Clock, Pause, Play, Plus, Trash2 } from 'lucide-react';
import type { ReminderRecord, ReminderRepeat } from '../types';
import { addReminder, deleteReminder, listReminders, updateReminder } from '../lib/reminders/store';
import { formatWhen } from '../lib/reminders/time';
import { PageHeader, InlineNote } from '../components/AppShell';
import { Badge, Button, EmptyState, Field, IconButton, Panel, PanelHeader, Select, TextInput } from '../components/ui/kit';
import { useConfirm } from '../components/ui/ConfirmProvider';
import { useRuntime } from '../store/useRuntime';

const REPEATS: { id: ReminderRepeat; label: string }[] = [
  { id: 'none', label: 'Once' },
  { id: 'daily', label: 'Every day' },
  { id: 'weekly', label: 'Every week' },
];

function toLocalInput(timestamp: number): string {
  const date = new Date(timestamp - new Date().getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

export default function RemindersPage() {
  const [reminders, setReminders] = useState<ReminderRecord[]>([]);
  const [text, setText] = useState('');
  const [when, setWhen] = useState(() => toLocalInput(Date.now() + 3_600_000));
  const [repeat, setRepeat] = useState<ReminderRepeat>('none');
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();
  const notify = useRuntime((state) => state.notify);
  const log = useRuntime((state) => state.log);

  const refresh = useCallback(async () => {
    setReminders(await listReminders());
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh]);

  const active = useMemo(() => reminders.filter((reminder) => reminder.enabled).length, [reminders]);

  const create = async () => {
    setError(null);
    if (!text.trim()) {
      setError('Write what you want to be reminded about.');
      return;
    }
    // datetime-local has no timezone suffix, so the browser parses it as local time.
    const parsed = when ? new Date(when).getTime() : Number.NaN;
    if (!Number.isFinite(parsed)) {
      setError('Pick a valid date and time.');
      return;
    }
    if (parsed <= Date.now()) {
      setError('That time is in the past.');
      return;
    }
    const reminder = await addReminder({ text, at: parsed, repeat });
    setText('');
    setRepeat('none');
    setWhen(toLocalInput(Date.now() + 3_600_000));
    await refresh();
    notify('Reminder scheduled', `${reminder.text} · ${formatWhen(reminder.at)}`, 'success');
    log('system', `Reminder created for ${formatWhen(reminder.at)}`);
  };

  const toggle = async (reminder: ReminderRecord) => {
    const next = !reminder.enabled;
    if (next && reminder.at <= Date.now()) {
      notify('Time already passed', 'Edit the time by creating a new reminder.', 'warn');
      return;
    }
    await updateReminder(reminder.id, { enabled: next });
    await refresh();
  };

  const remove = async (reminder: ReminderRecord) => {
    const ok = await confirm(`“${reminder.text}” will be removed.`, {
      title: 'Delete reminder?',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    await deleteReminder(reminder.id);
    await refresh();
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reminders"
        description="Local scheduled reminders. They fire while this app is open in a tab — a browser cannot wake itself in the background."
        icon={<BellRing size={18} />}
        actions={<Badge tone="mint">{active} active</Badge>}
      />

      <InlineNote>
        Reminders are stored in this browser only. System notifications also require the desktop-notification toggle in Settings and the
        browser permission.
      </InlineNote>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Panel>
          <PanelHeader title="New reminder" hint="Natural time also works in chat: SONIC REMIND ME … AT 18:30" icon={<Plus size={15} />} />
          <div className="space-y-3">
            <Field label="What">
              <TextInput value={text} onChange={(event) => setText(event.target.value)} placeholder="Drink water, review PR, call home…" />
            </Field>
            <Field label="When" hint="Your local time.">
              <TextInput type="datetime-local" value={when} onChange={(event) => setWhen(event.target.value)} />
            </Field>
            <Field label="Repeat">
              <Select value={repeat} onChange={(event) => setRepeat(event.target.value as ReminderRepeat)}>
                {REPEATS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            {error ? <p className="text-xs text-coral">{error}</p> : null}
            <Button variant="primary" className="w-full" onClick={() => void create()}>
              <Plus size={15} /> Schedule reminder
            </Button>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Scheduled" hint={`${reminders.length} total`} icon={<Clock size={15} />} />
          {reminders.length === 0 ? (
            <EmptyState icon={<BellRing size={20} />} title="No reminders yet" hint="Create one on the left, or ask SONIC in chat." />
          ) : (
            <ul className="space-y-2">
              {reminders.map((reminder) => (
                <li
                  key={reminder.id}
                  className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className={`text-sm ${reminder.enabled ? 'text-ink' : 'text-mute line-through'}`}>{reminder.text}</p>
                    <p className="mt-0.5 text-[11px] text-mute">
                      {formatWhen(reminder.at)}
                      {reminder.repeat !== 'none' ? ` · ${reminder.repeat}` : ''}
                      {reminder.lastFiredAt ? ' · fired once' : ''}
                    </p>
                  </div>
                  <IconButton
                    label={reminder.enabled ? 'Pause reminder' : 'Resume reminder'}
                    onClick={() => void toggle(reminder)}
                  >
                    {reminder.enabled ? <Pause size={15} /> : <Play size={15} />}
                  </IconButton>
                  <IconButton label="Delete reminder" onClick={() => void remove(reminder)}>
                    <Trash2 size={15} />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
