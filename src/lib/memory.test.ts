import { describe, expect, it } from 'vitest';
import { createMemory, exportMemories, importMemories, memoryContext, searchMemories } from './memory';

const memories = [
  createMemory({ title: 'Drink', content: 'Prefers tea over coffee', category: 'preference' }),
  createMemory({ title: 'Project', content: 'Building a delivery app for Dhaka', category: 'project' }),
  createMemory({ title: 'Lang', content: 'Writes in Bengali and English', category: 'personal' }),
];

describe('memory', () => {
  it('creates entries with category and timestamps', () => {
    const entry = createMemory({ title: '', content: '  a note  ', category: 'note' });
    expect(entry.content).toBe('a note');
    expect(entry.title.length).toBeGreaterThan(0);
    expect(entry.updatedAt).toBeGreaterThan(0);
  });

  it('searches title and content case-insensitively', () => {
    expect(searchMemories(memories, 'TEA')).toHaveLength(1);
    expect(searchMemories(memories, 'dhaka')[0].title).toBe('Project');
    expect(searchMemories(memories, 'nothing-here')).toHaveLength(0);
  });

  it('builds a bounded context digest for the model', () => {
    const context = memoryContext(memories, 'tea', 2);
    expect(context).toContain('tea');
    expect(context.split('\n').length).toBeLessThanOrEqual(2);
  });

  it('round-trips through export and import', () => {
    const payload = JSON.parse(exportMemories(memories));
    const restored = importMemories(payload);
    expect(restored).toHaveLength(memories.length);
    expect(restored[0].content).toBe(memories[0].content);
  });

  it('rejects a file that is not a memory export', () => {
    expect(() => importMemories({ nope: true })).toThrow();
  });
});
