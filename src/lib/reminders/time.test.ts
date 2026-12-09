import { describe, expect, it } from 'vitest';
import { formatWhen, nextOccurrence, parseWhen } from './time';

// Wednesday 2026-12-09 07:18 local time.
const NOW = new Date(2026, 11, 9, 7, 18, 0, 0).getTime();

describe('parseWhen', () => {
  it('parses relative minutes and hours', () => {
    expect(parseWhen('in 20 minutes', NOW)).toBe(NOW + 20 * 60_000);
    expect(parseWhen('in 2 hours', NOW)).toBe(NOW + 2 * 3_600_000);
  });

  it('parses a 24-hour clock time later today', () => {
    expect(parseWhen('18:30', NOW)).toBe(new Date(2026, 11, 9, 18, 30, 0, 0).getTime());
  });

  it('parses am/pm', () => {
    expect(parseWhen('6:30 pm', NOW)).toBe(new Date(2026, 11, 9, 18, 30, 0, 0).getTime());
    expect(parseWhen('9 am', NOW)).toBe(new Date(2026, 11, 9, 9, 0, 0, 0).getTime());
  });

  it('rolls a past clock time to tomorrow', () => {
    expect(parseWhen('06:00', NOW)).toBe(new Date(2026, 11, 10, 6, 0, 0, 0).getTime());
  });

  it('honours tomorrow', () => {
    expect(parseWhen('tomorrow 9:00', NOW)).toBe(new Date(2026, 11, 10, 9, 0, 0, 0).getTime());
  });

  it('does not treat unrelated digits as a time', () => {
    expect(parseWhen('buy 2 apples', NOW)).toBeNull();
    expect(parseWhen('', NOW)).toBeNull();
    expect(parseWhen('25:99', NOW)).toBeNull();
  });
});

describe('nextOccurrence', () => {
  const base = { at: NOW, repeat: 'daily' as const };

  it('advances daily reminders past the current time', () => {
    const next = nextOccurrence(base, NOW);
    expect(next).toBe(NOW + 24 * 3_600_000);
    expect(nextOccurrence(base, NOW + 2 * 24 * 3_600_000)).toBe(NOW + 3 * 24 * 3_600_000);
  });

  it('advances weekly reminders by a week', () => {
    expect(nextOccurrence({ at: NOW, repeat: 'weekly' }, NOW)).toBe(NOW + 7 * 24 * 3_600_000);
  });

  it('returns null for one-shot reminders', () => {
    expect(nextOccurrence({ at: NOW, repeat: 'none' }, NOW)).toBeNull();
  });
});

describe('formatWhen', () => {
  it('renders a readable local timestamp', () => {
    const formatted = formatWhen(new Date(2026, 11, 9, 18, 30).getTime());
    // Locale decides 12h/24h, so assert on the date and minute instead.
    expect(formatted).toContain('Dec');
    expect(formatted).toContain('30');
  });
});
