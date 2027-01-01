import { describe, expect, it } from 'vitest';
import { insertSequenced, isNextSequenced } from './queueOrder.js';

describe('insertSequenced', () => {
  it('keeps request order when later audio decodes first', () => {
    const queue: Array<{ sequence: number; value: string }> = [];

    insertSequenced(queue, { sequence: 2, value: 'second' });
    insertSequenced(queue, { sequence: 1, value: 'first' });
    insertSequenced(queue, { sequence: 3, value: 'third' });

    expect(queue.map((item) => item.value)).toEqual(['first', 'second', 'third']);
  });

  it('does not start a later request while an earlier sequence is missing', () => {
    const queue: Array<{ sequence: number; value: string }> = [];
    insertSequenced(queue, { sequence: 2, value: 'second' });
    expect(isNextSequenced(queue, 1)).toBe(false);
    insertSequenced(queue, { sequence: 1, value: 'first' });
    expect(isNextSequenced(queue, 1)).toBe(true);
  });
});
