import { deleteRecord, listRecords, newId, putRecord, stores } from '../db';
import type { ReminderRecord, ReminderRepeat } from '../../types';
import { nextOccurrence } from './time';

export async function listReminders(): Promise<ReminderRecord[]> {
  const reminders = await listRecords<ReminderRecord>(stores.reminders);
  return reminders.sort((a, b) => a.at - b.at);
}

export async function addReminder(input: { text: string; at: number; repeat?: ReminderRepeat }): Promise<ReminderRecord> {
  const reminder: ReminderRecord = {
    id: newId('rem'),
    text: input.text.trim() || 'Reminder',
    at: input.at,
    repeat: input.repeat ?? 'none',
    enabled: true,
    createdAt: Date.now(),
  };
  return putRecord(stores.reminders, reminder);
}

export async function updateReminder(id: string, patch: Partial<Omit<ReminderRecord, 'id'>>): Promise<ReminderRecord | null> {
  const existing = (await listRecords<ReminderRecord>(stores.reminders)).find((reminder) => reminder.id === id);
  if (!existing) return null;
  return putRecord(stores.reminders, { ...existing, ...patch });
}

export async function deleteReminder(id: string): Promise<void> {
  await deleteRecord(stores.reminders, id);
}

export function dueReminders(reminders: ReminderRecord[], now = Date.now()): ReminderRecord[] {
  return reminders.filter((reminder) => reminder.enabled && reminder.at <= now);
}

/**
 * Marks a reminder as fired: repeats are rescheduled to their next occurrence,
 * one-shot reminders are disabled. Returns the updated record.
 */
export async function markFired(reminder: ReminderRecord, now = Date.now()): Promise<ReminderRecord> {
  const next = nextOccurrence(reminder, now);
  return (
    (await updateReminder(reminder.id, {
      lastFiredAt: now,
      at: next ?? reminder.at,
      enabled: next !== null,
    })) ?? { ...reminder, lastFiredAt: now, enabled: next !== null }
  );
}
