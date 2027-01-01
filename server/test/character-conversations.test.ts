import { describe, expect, it } from 'vitest';
import { createInitialState } from '@dead-air/shared';
import type { ProviderInfo, SurvivorId } from '@dead-air/shared';
import { MockProvider } from '../src/ai/mock.js';
import { buildCharacterContext } from '../src/ai/prompt.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

function context(id: SurvivorId, transcript: string) {
  const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
  return buildCharacterContext(state, id, transcript);
}

describe('four independent survivor conversations', () => {
  it('gives each survivor a distinct voice and response', async () => {
    const mock = new MockProvider();
    const ward = await mock.generate(context('ward', 'What happened in Laboratory B?'));
    const mercer = await mock.generate(context('mercer', 'What did you find in the electrical network?'));
    const park = await mock.generate(context('park', 'What did you see when Adrian died?'));
    const sokolov = await mock.generate(context('sokolov', 'Who ordered the Laboratory B seal?'));

    expect(new Set([ward.dialogue, mercer.dialogue, park.dialogue, sokolov.dialogue]).size).toBe(4);
    expect(ward.dialogue.toLowerCase()).toMatch(/containment|classified|directive/);
    expect(mercer.dialogue.toLowerCase()).toMatch(/modif|wiring|electrical/);
    expect(park.dialogue.toLowerCase()).toMatch(/inconsistent|door|voice|account/);
    expect(sokolov.dialogue.toLowerCase()).toContain('ward');
  });

  it('includes objectives, emotions, relationships, and bounded private memory in context', () => {
    const ward = context('ward', 'Give me a status report.');
    expect(ward.character.objective).toContain('contain');
    expect(ward.character.fear).toBeGreaterThanOrEqual(0);
    expect(ward.relationships.some((relationship) => relationship.id === 'sokolov')).toBe(true);
    expect(ward.memories.secret.length).toBeGreaterThan(0);
    expect(JSON.stringify(ward)).not.toContain('undocumented modifications');
  });
});
