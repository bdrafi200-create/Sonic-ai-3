import { describe, expect, it } from 'vitest';
import { COMMAND_SPECS, commandHelp, parseCommand } from './spec';

describe('parseCommand', () => {
  it('returns null for ordinary chat', () => {
    expect(parseCommand('what is the status of my project?')).toBeNull();
    expect(parseCommand('tell me about the weather in Dhaka')).toBeNull();
    expect(parseCommand('')).toBeNull();
  });

  it('understands natural-language equivalents of an alias', () => {
    expect(parseCommand('remember that I like tea')).toMatchObject({ id: 'remember', arg: 'that I like tea' });
  });

  it('parses an exact alias without the SONIC prefix', () => {
    expect(parseCommand('status')).toEqual({ id: 'status', arg: '', raw: 'status' });
    expect(parseCommand('Help!')).toMatchObject({ id: 'help' });
  });

  it('accepts the SONIC and hey SONIC prefixes', () => {
    expect(parseCommand('SONIC HELP')).toMatchObject({ id: 'help' });
    expect(parseCommand('Hey Sonic, open settings')).toMatchObject({ id: 'open-settings' });
  });

  it('captures the placeholder argument', () => {
    expect(parseCommand('SONIC REMEMBER my flight is on Friday')).toEqual({
      id: 'remember',
      arg: 'my flight is on Friday',
      raw: 'SONIC REMEMBER my flight is on Friday',
    });
  });

  it('prefers the most specific alias', () => {
    expect(parseCommand('search memory dentist')).toMatchObject({ id: 'search-memory', arg: 'dentist' });
    expect(parseCommand('search bengali keyboard layout')).toMatchObject({ id: 'search-web', arg: 'bengali keyboard layout' });
  });

  it('reports unknown prefixed verbs instead of sending them to the model', () => {
    expect(parseCommand('SONIC dance for me')).toMatchObject({ id: 'unknown', arg: 'dance for me' });
  });

  it('reports a prefixed alias whose placeholder is empty', () => {
    expect(parseCommand('SONIC SEARCH')).toMatchObject({ id: 'unknown' });
  });

  it('has a unique id per spec and a parser entry for every usage', () => {
    const ids = COMMAND_SPECS.map((spec) => spec.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const spec of COMMAND_SPECS) {
      const example = spec.usage.replace(/\[[^\]]+\]/g, 'sample value');
      expect(parseCommand(example), `usage "${spec.usage}" must parse`).toMatchObject({ id: spec.id });
    }
  });

  it('documents every command in the help text', () => {
    const help = commandHelp();
    for (const spec of COMMAND_SPECS) {
      expect(help).toContain(spec.usage);
    }
  });
});
