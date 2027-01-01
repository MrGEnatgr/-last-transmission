import { describe, expect, it } from 'vitest';
import { createInitialState } from '../src/index.js';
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
});
