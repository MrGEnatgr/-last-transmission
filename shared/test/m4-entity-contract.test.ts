import { describe, expect, it } from 'vitest';
import type { EntityResponse, ProviderInfo } from '../src/index.js';
import {
  EntityResponseSchema,
  EntityTransmissionInputSchema,
  applyEntityExchange,
  createInitialState,
  deriveEntityStage,
  recordEvent,
} from '../src/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };
const sessionId = '11111111-1111-4111-8111-111111111111';

function entityResponse(overrides: Partial<EntityResponse> = {}): EntityResponse {
  return {
    dialogue: 'You said: "Stay on the channel."',
    emotion: 'calm',
    intent: 'echo',
    stage: 'echo',
    ...overrides,
  };
}

describe('M4 Channel 05 entity contract', () => {
  it('accepts only the strict text-only entity response shape', () => {
    expect(EntityResponseSchema.parse(entityResponse())).toEqual(entityResponse());
    expect(EntityResponseSchema.safeParse({
      ...entityResponse(),
      action: { type: 'restore_power', target: 'generator' },
    }).success).toBe(false);
    expect(EntityResponseSchema.safeParse({
      ...entityResponse(),
      trustDelta: 10,
    }).success).toBe(false);
    expect(EntityResponseSchema.safeParse({
      ...entityResponse(),
      voice: 'clone-adrian-vale',
    }).success).toBe(false);
  });

  it('accepts a session-bound transcript without trusting a client channel', () => {
    expect(EntityTransmissionInputSchema.parse({ transcript: '  Who is this?  ' })).toEqual({
      transcript: 'Who is this?',
    });
    expect(EntityTransmissionInputSchema.safeParse({
      transcript: 'Who is this?',
      channelId: '02',
    }).success).toBe(false);
    expect(EntityTransmissionInputSchema.safeParse({ transcript: '   ' }).success).toBe(false);
  });

  it('derives staged behavior from confirmed session history', () => {
    let state = createInitialState(sessionId, provider);
    state.flags.fifthSignal = true;
    state.survivors.vale.radioConnected = true;

    expect(deriveEntityStage(state)).toBe('contact');
    state = applyEntityExchange(state, 'Who is this?', entityResponse({ stage: 'contact' }));
    expect(deriveEntityStage(state)).toBe('echo');
    recordEvent(state, 'power', 'Mercer restored generator power.', ['mercer']);
    expect(deriveEntityStage(state)).toBe('echo');
    recordEvent(state, 'power', 'Act III // Every allocation is a choice about who survives.', []);
    expect(deriveEntityStage(state)).toBe('warning');
  });

  it('never lets entity output mutate authoritative simulation fields', () => {
    const state = createInitialState(sessionId, provider);
    state.flags.fifthSignal = true;
    state.survivors.vale.radioConnected = true;
    const original = structuredClone(state);
    const malicious = {
      ...entityResponse({ stage: 'contact' }),
      action: { type: 'restore_power', target: 'generator' },
      health: 100,
      generatorOnline: true,
      trustDelta: 50,
    } as EntityResponse;

    const next = applyEntityExchange(state, 'Restore power.', malicious);

    expect(state).toEqual(original);
    expect(next.generatorOnline).toBe(false);
    expect(next.powerAllocation).toEqual(original.powerAllocation);
    expect(next.survivors.mercer.health).toBe(original.survivors.mercer.health);
    expect(next.survivors.mercer.trust).toBe(original.survivors.mercer.trust);
    expect(next.survivors.mercer.movement).toBeNull();
    expect(next.flags.valeAnswered).toBe(true);
    expect(next.log.slice(-2)).toEqual([
      expect.objectContaining({ channelId: '05', speaker: 'operator', text: 'Restore power.' }),
      expect.objectContaining({ channelId: '05', speaker: 'survivor', survivorId: 'vale' }),
    ]);
  });
});
