import type { Reminder } from './types';
import { newId } from './util';

function atTime(base: Date, hours: number, minutes: number, addDay: boolean): number {
  const d = new Date(base);
  d.setSeconds(0, 0);
  d.setHours(hours, minutes, 0, 0);
  if (addDay || d.getTime() <= base.getTime()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

/** Parses "in 10 minutes", "18:30", "5pm", "tomorrow 9:00", "2026-12-10T09:00". */
export function parseWhen(spec: string, now = new Date()): number | null {
  const text = spec.trim().toLowerCase();
  if (!text) return null;

  const rel = /^in\s+(\d+)\s*(min(?:ute)?s?|m|hours?|hrs?|h|days?|d)$/.exec(text);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2];
    const ms = unit.startsWith('d') ? n * 86400000 : unit.startsWith('h') ? n * 3600000 : n * 60000;
    return now.getTime() + ms;
  }

  const tomorrow = /^tomorrow(?:\s+(?:at\s+)?(.+))?$/.exec(text);
  if (tomorrow) {
    const timePart = tomorrow[1] ?? '09:00';
    const parsed = parseClock(timePart);
    if (!parsed) return null;
    return atTime(now, parsed.hours, parsed.minutes, true);
  }

  const iso = Date.parse(spec);
  if (/^\d{4}-\d{2}-\d{2}/.test(text) && !Number.isNaN(iso)) return iso;

  const clock = parseClock(text.replace(/^at\s+/, ''));
  if (clock) return atTime(now, clock.hours, clock.minutes, false);

  return null;
}

export function parseClock(text: string): { hours: number; minutes: number } | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(text.trim().toLowerCase());
  if (!m) return null;
  let hours = Number(m[1]);
  const minutes = Number(m[2] ?? 0);
  const meridiem = m[3];
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = meridiem === 'pm' ? (hours % 12) + 12 : hours % 12;
  } else if (hours > 23) {
    return null;
  }
  return { hours, minutes };
}

export function createReminder(text: string, at: number, repeat: Reminder['repeat'] = 'none'): Reminder {
  return { id: newId('rem'), text: text.trim(), at, repeat, enabled: true };
}

export function dueReminders(list: Reminder[], now = Date.now()): Reminder[] {
  return list.filter((r) => r.enabled && r.at <= now && (!r.firedAt || r.repeat !== 'none'));
}

export function nextOccurrence(reminder: Reminder, from = Date.now()): number {
  if (reminder.repeat === 'daily') {
    const step = 86400000;
    return reminder.at + Math.ceil((from - reminder.at) / step) * step;
  }
  if (reminder.repeat === 'weekly') {
    const step = 7 * 86400000;
    return reminder.at + Math.ceil((from - reminder.at) / step) * step;
  }
  return reminder.at;
}

export function describeReminder(reminder: Reminder): string {
  const when = new Date(reminder.at).toLocaleString([], {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
  return `${reminder.text} — ${when}${reminder.repeat === 'none' ? '' : ` (${reminder.repeat})`}`;
}
