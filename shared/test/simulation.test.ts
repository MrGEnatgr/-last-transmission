import { describe, expect, it } from 'vitest';
import type { AiResponse, ProviderInfo } from '../src/index.js';
import {
  advanceSimulation,
  applyResponse,
  createInitialState,
  getAdjacentRooms,
  validateAction,
} from '../src/simulation/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };

function reply(overrides: Partial<AiResponse> = {}): AiResponse {
  return {
    dialogue: 'Copy that. I am moving.',
    emotion: 'anxious',
    intent: 'follow',
    action: { type: 'wait', target: null },
    trustDelta: 1,
    stressDelta: 2,
    memory: 'Operator gave a new instruction.',
    ...overrides,
  };
}

describe('facility graph', () => {
  it('starts Mercer in storage beside the generator', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    expect(state.survivors.mercer.location).toBe('storage');
    expect(getAdjacentRooms('storage')).toContain('generator');
    expect(state.generatorOnline).toBe(false);
    expect(state.doors['lab-b-seal'].locked).toBe(true);
    expect(state.survivors.vale.status).toBe('deceased');
  });
});

describe('movement validation', () => {
  it('accepts an adjacent move and completes it after travel time', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const action = { type: 'move' as const, target: 'generator' };
    const validation = validateAction(initial, 'mercer', action);

    expect(validation.accepted).toBe(true);
    const moved = applyResponse(initial, 'mercer', 'Go to the generator.', reply({ action })).state;
    expect(moved.survivors.mercer.movement?.to).toBe('generator');

    const arrived = advanceSimulation(moved, 10);
    expect(arrived.survivors.mercer.location).toBe('generator');
    expect(arrived.survivors.mercer.movement).toBeNull();
  });

  it('rejects non-adjacent movement without mutating location', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const result = applyResponse(
      initial,
      'mercer',
      'Go to medical.',
      reply({ action: { type: 'move', target: 'medical' } }),
    );

    expect(result.actionResult?.accepted).toBe(false);
    expect(result.state.survivors.mercer.location).toBe('storage');
    expect(result.state.survivors.mercer.movement).toBeNull();
  });

  it('rejects movement through the sealed laboratory door', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    initial.survivors.mercer.location = 'central-corridor';
    const result = applyResponse(
      initial,
      'mercer',
      'Enter lab B.',
      reply({ action: { type: 'move', target: 'lab-b' } }),
    );

    expect(result.actionResult?.accepted).toBe(false);
    expect(result.state.survivors.mercer.location).toBe('central-corridor');
  });

  it('turns an impossible action into a deterministic refusal and memory', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const result = applyResponse(
      initial,
      'mercer',
      'Go to medical.',
      reply({
        dialogue: 'Moving to medical now.',
        action: { type: 'move', target: 'medical' },
        memory: 'Operator sent Mercer to medical.',
      }),
    );

    expect(result.actionResult.accepted).toBe(false);
    expect(result.response.dialogue).toContain('not connected');
    expect(result.response.intent).toBe('refuse');
    expect(result.state.survivors.mercer.memories.at(-1)).toContain('rejected');
    expect(result.state.log.at(-1)?.text).toContain('not connected');
  });
});

describe('power and environment', () => {
  it('only restores power while Mercer is in the generator room', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const tooFar = applyResponse(
      initial,
      'mercer',
      'Restore power.',
      reply({ action: { type: 'restore_power', target: 'generator' } }),
    );
    expect(tooFar.actionResult?.accepted).toBe(false);
    expect(tooFar.state.generatorOnline).toBe(false);

    tooFar.state.survivors.mercer.location = 'generator';
    const restored = applyResponse(
      tooFar.state,
      'mercer',
      'Restore power.',
      reply({ action: { type: 'restore_power', target: 'generator' } }),
    );
    expect(restored.actionResult?.accepted).toBe(true);
    expect(restored.state.generatorOnline).toBe(true);
    expect(restored.state.doors['lab-b-seal'].locked).toBe(false);
    expect(restored.state.flags.powerRestored).toBe(true);
  });

  it('drops heat and power offline, then warms after restoration', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const colder = advanceSimulation(initial, 30);
    expect(colder.stationTemperature).toBeLessThan(initial.stationTemperature);
    expect(colder.emergencyPower).toBeLessThan(initial.emergencyPower);

    colder.survivors.mercer.location = 'generator';
    const restored = applyResponse(
      colder,
      'mercer',
      'Restore power.',
      reply({ action: { type: 'restore_power', target: 'generator' } }),
    ).state;
    const warmer = advanceSimulation(restored, 30);
    expect(warmer.stationTemperature).toBeGreaterThan(restored.stationTemperature);
  });

  it('makes Laboratory B enterable after the seal is released', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    initial.survivors.mercer.location = 'generator';
    const restored = applyResponse(
      initial,
      'mercer',
      'Restore power.',
      reply({ action: { type: 'restore_power', target: 'generator' } }),
    ).state;
    restored.survivors.mercer.location = 'lab-a';

    const validation = validateAction(restored, 'mercer', { type: 'move', target: 'lab-b' });
    expect(validation.accepted).toBe(true);
    expect(restored.rooms['lab-b'].hazard).toBe('none');
  });
});

describe('memory, trust, and narrative', () => {
  it('bounds memory and clamps trust and stress', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    for (let index = 0; index < 20; index += 1) {
      state = applyResponse(
        state,
        'mercer',
        `Instruction ${index}`,
        reply({
          memory: `Memory ${index}`,
          trustDelta: 10,
          stressDelta: 20,
        }),
      ).state;
    }

    expect(state.survivors.mercer.memories).toHaveLength(12);
    expect(state.survivors.mercer.memories.at(-1)).toBe('Memory 19');
    expect(state.survivors.mercer.trust).toBe(100);
    expect(state.survivors.mercer.stress).toBe(100);
    expect(state.log.length).toBeLessThanOrEqual(80);
  });

  it('introduces the fifth signal after the first meaningful contact', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    expect(initial.flags.fifthSignal).toBe(false);

    const contacted = applyResponse(initial, 'mercer', 'I am here. Go to the generator.', reply()).state;
    expect(contacted.flags.firstContact).toBe(true);
    expect(contacted.flags.fifthSignal).toBe(true);
    expect(contacted.narrativeStage).toBe('fifth-signal');
  });

  it('creates a clean state on restart', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const played = applyResponse(initial, 'mercer', 'Go to the generator.', reply()).state;
    const restarted = createInitialState('22222222-2222-4222-8222-222222222222', provider);

    expect(played.survivors.mercer.memories.length).toBeGreaterThan(0);
    expect(restarted.survivors.mercer.memories).toHaveLength(0);
    expect(restarted.flags.fifthSignal).toBe(false);
    expect(restarted.sessionId).not.toBe(played.sessionId);
  });

  it('rejects transmissions after the incident has ended without mutating state', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    initial.ending = 'dead-air';
    initial.narrativeStage = 'complete';
    const logLength = initial.log.length;

    const result = applyResponse(
      initial,
      'mercer',
      'Evacuate.',
      reply({ action: { type: 'evacuate', target: 'emergency-shelter' } }),
    );

    expect(result.actionResult.accepted).toBe(false);
    expect(result.actionResult.reason).toMatch(/complete/i);
    expect(result.state.log).toHaveLength(logLength);
    expect(result.state.replay).toHaveLength(0);
    expect(result.state.survivors.mercer.evacuated).toBe(false);
  });
});
