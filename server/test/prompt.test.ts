import { describe, expect, it } from 'vitest';
import { applyResponse, createInitialState } from '@dead-air/shared';
import type { AiResponse, ProviderInfo } from '@dead-air/shared';
import { buildCharacterContext } from '../src/ai/prompt.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

function reply(overrides: Partial<AiResponse> = {}): AiResponse {
  return {
    dialogue: 'Copy.',
    emotion: 'anxious',
    intent: 'follow',
    action: { type: 'wait', target: null },
    trustDelta: 0,
    stressDelta: 0,
    memory: 'Operator made contact.',
    ...overrides,
  };
}

describe('buildCharacterContext', () => {
  it('includes only the active character’s private knowledge and channel history', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state = applyResponse(state, 'ward', 'Tell me what happened in the lab.', reply()).state;
    state = applyResponse(state, 'mercer', 'Go to the generator.', reply()).state;

    const context = buildCharacterContext(state, 'mercer', 'Go to the generator.');
    const serialized = JSON.stringify(context);

    expect(serialized).toContain('Daniel Mercer');
    expect(serialized).toContain('generator');
    expect(serialized).not.toContain('laboratory breach occurred');
    expect(context.recentConversation.every((entry) => entry.channelId === '02')).toBe(true);
    expect(context.recentConversation.length).toBeLessThanOrEqual(8);
  });

  it('offers only reachable movement actions', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const context = buildCharacterContext(state, 'mercer', 'Where can I go?');
    const targets = context.availableActions
      .filter((action) => action.type === 'move')
      .map((action) => action.target);

    expect(targets).toContain('generator');
    expect(targets).not.toContain('medical');
  });

  it('offers contextual power, treatment, shelter, and evacuation actions', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.mercer.location = 'generator';
    state.survivors.park.location = 'generator';
    state.survivors.park.health = 40;
    state.generatorOnline = true;
    state.generatorCapacity = 3;
    state.powerAllocation.medical = true;
    state.powerAllocation.security = false;

    const generator = buildCharacterContext(state, 'mercer', 'Allocate power and treat Park.');
    expect(generator.availableActions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'allocate_power', target: 'heating' }),
      expect.objectContaining({ type: 'upgrade_generator', target: 'generator' }),
      expect.objectContaining({ type: 'treat', target: 'park' }),
    ]));

    state.survivors.mercer.location = 'security';
    state.extractionOpen = true;
    const shelter = buildCharacterContext(state, 'mercer', 'Get to safety.');
    expect(shelter.availableActions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'shelter', target: 'emergency-shelter' }),
    ]));

    state.survivors.mercer.location = 'emergency-shelter';
    const extraction = buildCharacterContext(state, 'mercer', 'Evacuate.');
    expect(extraction.availableActions).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'evacuate', target: 'emergency-shelter' }),
    ]));
  });
});
