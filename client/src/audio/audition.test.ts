import { describe, expect, it } from 'vitest';
import type { SurvivorId } from '@dead-air/shared';
import { getAuditionInstruction } from './audition.js';

describe('getAuditionInstruction', () => {
  it('returns distinct restrained direction for every character', () => {
    const ids: SurvivorId[] = ['ward', 'mercer', 'park', 'sokolov', 'vale'];
    const instructions = ids.map(getAuditionInstruction);

    expect(new Set(instructions).size).toBe(ids.length);
    expect(getAuditionInstruction('vale').toLowerCase()).toContain('no horror');
  });
});
