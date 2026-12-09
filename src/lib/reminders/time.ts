import type { ReminderRecord } from '../../types';

const MINUTE = 60_000;

/**
 * Parses a human time expression into a timestamp.
 *
 * Supported (and tested): "in 20 minutes", "in 2 hours", "18:30",
 * "6:30 pm", "6 pm", optionally with "tomorrow". Anything else returns null so
 * the caller can ask again instead of guessing.
 */
export function parseWhen(input: string, now = Date.now()): number | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;

  const relative = text.match(/\bin\s+(\d{1,4})\s*(second|sec|minute|min|hour|hr)s?\b/);
  if (relative) {
    const amount = Number(relative[1]);
    const unit = relative[2];
    const unitMs = unit.startsWith('s') ? 1000 : unit.startsWith('h') ? 3_600_000 : MINUTE;
    return now + amount * unitMs;
  }

  const tomorrow = /\btomorrow\b/.test(text);
  const clock = text.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/) ?? text.match(/(\d{1,2})\s*(am|pm)/);
  if (!clock) return null;

  let hour = Number(clock[1]);
  const minute = clock[2] && /^\d{2}$/.test(clock[2]) ? Number(clock[2]) : 0;
  const meridiem = clock[3] ?? (clock[2] === 'am' || clock[2] === 'pm' ? clock[2] : undefined);
  if (meridiem === 'pm' && hour < 12) hour += 12;
  if (meridiem === 'am' && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;

  const date = new Date(now);
  if (tomorrow) date.setDate(date.getDate() + 1);
  date.setHours(hour, minute, 0, 0);
  let timestamp = date.getTime();
  if (!tomorrow && timestamp <= now) timestamp += 24 * 3_600_000;
  return timestamp;
}

/** Next occurrence for a repeating reminder, or null when it does not repeat. */
export function nextOccurrence(reminder: Pick<ReminderRecord, 'at' | 'repeat'>, from = Date.now()): number | null {
  if (reminder.repeat === 'none') return null;
  const step = reminder.repeat === 'daily' ? 24 * 3_600_000 : 7 * 24 * 3_600_000;
  let next = reminder.at + step;
  while (next <= from) next += step;
  return next;
}

export function formatWhen(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
