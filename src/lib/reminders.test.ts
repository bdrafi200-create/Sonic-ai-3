import { describe, expect, it } from 'vitest';
import { createReminder, describeReminder, dueReminders, nextOccurrence, parseClock, parseWhen } from './reminders';

const base = new Date('2026-12-09T10:00:00');

describe('parseWhen', () => {
  it('parses relative offsets', () => {
    expect(parseWhen('in 10 minutes', base)).toBe(base.getTime() + 600000);
    expect(parseWhen('in 2 hours', base)).toBe(base.getTime() + 7200000);
    expect(parseWhen('in 1 day', base)).toBe(base.getTime() + 86400000);
  });

  it('parses 24h and 12h clock times', () => {
    expect(new Date(parseWhen('18:30', base)!).getHours()).toBe(18);
    expect(new Date(parseWhen('5pm', base)!).getHours()).toBe(17);
    expect(new Date(parseWhen('at 7:15 am', base)!).getMinutes()).toBe(15);
  });

  it('rolls a past time to tomorrow', () => {
    const next = new Date(parseWhen('09:00', base)!);
    expect(next.getDate()).toBe(10);
    expect(next.getHours()).toBe(9);
  });

  it('handles "tomorrow at"', () => {
    const next = new Date(parseWhen('tomorrow at 09:00', base)!);
    expect(next.getDate()).toBe(10);
    expect(next.getHours()).toBe(9);
  });

  it('rejects nonsense', () => {
    expect(parseWhen('whenever', base)).toBeNull();
    expect(parseClock('99:99')).toBeNull();
  });
});

describe('reminder scheduling', () => {
  it('finds due reminders only', () => {
    const past = createReminder('call mom', Date.now() - 1000);
    const future = createReminder('later', Date.now() + 600000);
    const due = dueReminders([past, future]);
    expect(due.map((r) => r.text)).toEqual(['call mom']);
  });

  it('advances repeating reminders past now', () => {
    const daily = createReminder('stand up', Date.parse('2026-12-01T09:00:00'), 'daily');
    const next = nextOccurrence(daily, Date.parse('2026-12-09T10:00:00'));
    expect(next).toBe(Date.parse('2026-12-10T09:00:00'));
  });

  it('describes a reminder with its time', () => {
    const reminder = createReminder('pay bill', Date.parse('2026-12-09T18:30:00'));
    expect(describeReminder(reminder)).toContain('pay bill');
  });
});
