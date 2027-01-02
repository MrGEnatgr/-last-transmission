import { describe, expect, it } from 'vitest';
import { createInitialState, recordEvent } from '../src/index.js';
import { toPublicGameState } from '../src/serialization.js';

const provider = { mode: 'mock' as const, model: null, label: 'MOCK ADAPTER — NOT STEP 5' };

describe('toPublicGameState', () => {
  it('removes AI-only survivor knowledge from browser payloads', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const publicState = toPublicGameState(state);
    const serialized = JSON.stringify(publicState);

    expect(serialized).not.toContain('privateFacts');
    expect(serialized).not.toContain('replay');
    expect(serialized).not.toContain('bypassed a safety relay');
    expect(serialized).not.toContain('laboratory breach occurred');
    expect(serialized).not.toContain('"emotion"');
    expect(serialized).not.toContain('"intent"');
    expect(publicState.survivors.mercer.location).toBe('storage');
    expect(publicState.log.length).toBe(state.log.length);
  });

  it('omits character-private events and report timeline entries', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    recordEvent(state, 'private', 'Ward authorized the unsafe experiment.', ['ward']);
    recordEvent(state, 'scenario', 'The station lost power.', []);
    const publicState = toPublicGameState(state);
    const serialized = JSON.stringify(publicState);

    expect(serialized).not.toContain('Ward authorized the unsafe experiment.');
    expect(serialized).toContain('The station lost power.');
  });

  it('keeps sanitized operator-visible encounter events without character scope', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    recordEvent(state, 'encounter', 'Ward and Park crossed paths in Storage.', ['ward', 'park']);
    const publicState = toPublicGameState(state);

    expect(publicState.events).toContainEqual(expect.objectContaining({
      type: 'encounter',
      text: 'Ward and Park crossed paths in Storage.',
      characters: [],
    }));
  });
});
