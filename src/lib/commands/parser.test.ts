import { describe, expect, it } from 'vitest';
import { detectIntent, looksLikeCommand, parseCommand, RULES } from './parser';

describe('command parser', () => {
  it('recognises every declared command example', () => {
    for (const rule of RULES) {
      const parsed = parseCommand(rule.example);
      expect(parsed, `example "${rule.example}" should parse`).not.toBeNull();
      expect(parsed?.id).toBe(rule.id);
    }
  });

  it('captures arguments without changing their case', () => {
    const parsed = parseCommand('sonic open website https://Example.com/Path');
    expect(parsed?.id).toBe('web.open');
    expect(parsed?.args.url).toBe('https://Example.com/Path');
  });

  it('prefers the specific voice command over the general stop command', () => {
    expect(parseCommand('SONIC STOP LISTENING')?.id).toBe('voice.stopListening');
    expect(parseCommand('SONIC STOP')?.id).toBe('general.stop');
  });

  it('does not treat "search memory" as a web search', () => {
    expect(parseCommand('SONIC SEARCH MEMORY holiday plans')?.id).toBe('memory.search');
    expect(parseCommand('SONIC SEARCH weather today')?.id).toBe('web.search');
  });

  it('flags commands that need confirmation', () => {
    expect(parseCommand('SONIC CLEAR MEMORY')?.needsConfirm).toBe(true);
    expect(parseCommand('SONIC SHOW MEMORY')?.needsConfirm).toBe(false);
  });

  it('returns null for unknown commands and plain chat', () => {
    expect(parseCommand('SONIC DANCE')).toBeNull();
    expect(parseCommand('hello there')).toBeNull();
  });

  it('only treats SONIC-prefixed text as a command', () => {
    expect(looksLikeCommand('sonic help')).toBe(true);
    expect(looksLikeCommand('please help')).toBe(false);
  });
});

describe('natural language intents', () => {
  it('maps "remind me ... at ..." to the reminder command', () => {
    const intent = detectIntent('remind me to call mom at 18:30');
    expect(intent?.id).toBe('reminder.create');
    expect(intent?.args.text).toBe('call mom');
    expect(intent?.args.when).toBe('18:30');
  });

  it('maps "remember that ..." to memory save', () => {
    const intent = detectIntent('remember that I prefer tea');
    expect(intent?.id).toBe('memory.remember');
    expect(intent?.args.content).toBe('I prefer tea');
  });

  it('maps search and open phrases', () => {
    expect(detectIntent('search for solar panels')?.args.query).toBe('solar panels');
    expect(detectIntent('open example.com')?.id).toBe('web.open');
  });

  it('leaves ordinary questions to the AI', () => {
    expect(detectIntent('what is a monad?')).toBeNull();
  });

  it('maps plain interruption words onto the voice commands', () => {
    expect(detectIntent('stop')?.id).toBe('general.stop');
    expect(detectIntent('be quiet')?.id).toBe('general.stop');
    expect(detectIntent('pause')?.id).toBe('general.pause');
    expect(detectIntent('never mind')?.id).toBe('general.cancel');
    expect(detectIntent('mute')?.id).toBe('voice.mute');
  });

  it('parses pause, rest and the explicit stop listening command', () => {
    expect(parseCommand('SONIC PAUSE')?.id).toBe('general.pause');
    expect(parseCommand('SONIC REST')?.id).toBe('general.rest');
    expect(parseCommand('SONIC STOP LISTENING')?.id).toBe('voice.stopListening');
  });
});
