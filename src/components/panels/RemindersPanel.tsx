import { useState } from 'react';
import { useApp } from '../../lib/store';
import { useSonic } from '../../lib/sonicApi';
import { parseWhen } from '../../lib/reminders';
import type { Reminder } from '../../lib/types';
import { Badge, Button, Empty, Field, Icon, Input, Select } from '../ui';

function localInput(offsetMinutes = 30): string {
  const d = new Date(Date.now() + offsetMinutes * 60000);
  d.setSeconds(0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function RemindersPanel() {
  const { state, set } = useApp();
  const { addReminder, toast, confirm } = useSonic();
  const [text, setText] = useState('');
  const [when, setWhen] = useState(localInput());
  const [repeat, setRepeat] = useState<Reminder['repeat']>('none');
  const [permission, setPermission] = useState<string>('Notification' in window ? Notification.permission : 'unsupported');

  const create = () => {
    if (!text.trim()) return;
    const at = parseWhen(when);
    if (!at) { toast('Pick a valid date and time.', 'warn'); return; }
    addReminder(text, at, repeat);
    setText('');
    setWhen(localInput());
    toast(`Reminder set for ${new Date(at).toLocaleString()}`, 'ok');
  };

  const askPermission = async () => {
    if (!('Notification' in window)) { setPermission('unsupported'); return; }
    const result = await Notification.requestPermission();
    setPermission(result);
  };

  const sorted = [...state.reminders].sort((a, b) => a.at - b.at);

  return (
    <div className="space-y-4">
      <div className="glass-soft p-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Field label="Reminder">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Call mom" onKeyDown={(e) => { if (e.key === 'Enter') create(); }} />
          </Field>
          <Field label="When">
            <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Field>
        </div>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <Field label="Repeat">
            <Select value={repeat} onChange={(e) => setRepeat(e.target.value as Reminder['repeat'])} className="w-auto">
              <option value="none">Once</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </Select>
          </Field>
          <Button variant="primary" size="sm" onClick={create} disabled={!text.trim()}><Icon name="plus" className="h-3.5 w-3.5" />Add reminder</Button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge tone={permission === 'granted' ? 'ok' : permission === 'denied' ? 'error' : 'warn'}>notifications: {permission}</Badge>
          {permission === 'default' && <Button size="sm" variant="subtle" onClick={() => void askPermission()}>Allow notifications</Button>}
          <span className="text-[11px] text-slate-500">Reminders fire while SONIC is open in this tab — browsers cannot run timers in the background.</span>
        </div>
      </div>

      {sorted.length === 0 ? (
        <Empty icon="bell" title="No reminders yet">Add one above, or type “SONIC REMIND ME call mom AT 18:30”.</Empty>
      ) : (
        <ul className="space-y-2">
          {sorted.map((reminder) => (
            <li key={reminder.id} className="glass-soft flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="text-sm text-slate-100">{reminder.text}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {new Date(reminder.at).toLocaleString()} · {reminder.repeat}
                  {reminder.firedAt ? ` · last fired ${new Date(reminder.firedAt).toLocaleTimeString()}` : ''}
                </p>
                {!reminder.enabled && <Badge tone="muted">done / disabled</Badge>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={reminder.enabled}
                  aria-label={`${reminder.enabled ? 'Disable' : 'Enable'} reminder`}
                  onClick={() => set((prev) => ({ ...prev, reminders: prev.reminders.map((r) => (r.id === reminder.id ? { ...r, enabled: !r.enabled } : r)) }))}
                  className={`relative h-5 w-9 rounded-full border transition ${reminder.enabled ? 'border-cyan-400/60 bg-cyan-400/30' : 'border-white/15 bg-white/5'}`}
                >
                  <span className="absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white transition-all" style={{ left: reminder.enabled ? 18 : 3 }} />
                </button>
                <Button size="sm" variant="ghost" aria-label="Delete reminder" onClick={async () => {
                  if (!(await confirm(`Delete reminder "${reminder.text}"?`))) return;
                  set((prev) => ({ ...prev, reminders: prev.reminders.filter((r) => r.id !== reminder.id) }));
                }}><Icon name="trash" className="h-3.5 w-3.5" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
