import { describe, expect, it } from 'vitest';
import type { AiResponse, ProviderInfo, SurvivorId } from '../src/index.js';
import {
  addCharacterMemory,
  advanceSimulation,
  applyResponse,
  createInitialState,
} from '../src/index.js';

const provider: ProviderInfo = { mode: 'mock', model: null, label: 'MOCK ADAPTER' };
const living: SurvivorId[] = ['ward', 'mercer', 'park', 'sokolov'];

function reply(action: AiResponse['action'], overrides: Partial<AiResponse> = {}): AiResponse {
  return {
    dialogue: 'Copy.',
    emotion: 'calm',
    intent: 'follow',
    action,
    trustDelta: 0,
    stressDelta: 0,
    memory: 'Operator issued an instruction.',
    ...overrides,
  };
}

describe('power management', () => {
  it('limits emergency power to two systems until generator capacity is upgraded', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.ward.location = 'generator';

    const overloaded = applyResponse(state, 'ward', 'Route power to medical.', reply({ type: 'allocate_power', target: 'medical' }));
    expect(overloaded.actionResult.accepted).toBe(false);

    const shedSecurity = applyResponse(overloaded.state, 'ward', 'Shut down security power.', reply({ type: 'allocate_power', target: 'security' }));
    expect(shedSecurity.actionResult.accepted).toBe(true);
    expect(shedSecurity.state.powerAllocation.security).toBe(false);

    const medical = applyResponse(shedSecurity.state, 'ward', 'Route power to medical.', reply({ type: 'allocate_power', target: 'medical' }));
    expect(medical.actionResult.accepted).toBe(true);
    expect(medical.state.powerAllocation.medical).toBe(true);
    expect(Object.values(medical.state.powerAllocation).filter(Boolean)).toHaveLength(2);
  });

  it('upgrades generator capacity at the generator room', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.mercer.location = 'generator';
    state.generatorOnline = true;

    const upgraded = applyResponse(state, 'mercer', 'Upgrade the generator.', reply({ type: 'upgrade_generator', target: 'generator' }));
    expect(upgraded.actionResult.accepted).toBe(true);
    expect(upgraded.state.generatorCapacity).toBe(3);
    expect(upgraded.state.flags.generatorUpgraded).toBe(true);
  });
});

describe('living station', () => {
  it('accumulates fractional time without changing fixed-step outcomes', () => {
    const initial = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const split = advanceSimulation(advanceSimulation(initial, 0.5), 0.5);
    const whole = advanceSimulation(initial, 1);

    expect(split.elapsedSeconds).toBe(1);
    expect(split.simulationRemainder).toBe(0);
    expect(split.stationTemperature).toBe(whole.stationTemperature);
    expect(split.emergencyPower).toBe(whole.emergencyPower);
    expect(split.survivors.mercer.fatigue).toBe(whole.survivors.mercer.fatigue);
  });

  it('increases exposure and injury risk in extreme cold', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.mercer.location = 'maintenance-tunnel';
    const exposed = advanceSimulation(state, 120);

    expect(exposed.survivors.mercer.exposure).toBeGreaterThan(state.survivors.mercer.exposure);
    expect(exposed.survivors.mercer.health).toBeLessThan(state.survivors.mercer.health);
  });

  it('recovers injured survivors when medical power is available', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.park.location = 'medical';
    state.survivors.park.health = 50;
    state.survivors.park.injuries = ['hypothermia'];
    state.powerAllocation.medical = true;
    const treated = advanceSimulation(state, 60);

    expect(treated.survivors.park.health).toBeGreaterThan(50);
    expect(treated.survivors.park.exposure).toBeLessThan(state.survivors.park.exposure);
  });

  it('moves survivors autonomously toward immediate objectives', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    const active = advanceSimulation(state, 45);

    expect(active.survivors.mercer.location).toBe('generator');
    expect(active.survivors.mercer.activity).not.toBe('moving');
  });

  it('shares relevant knowledge during a bounded co-location encounter', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.ward.location = 'central-corridor';
    state.survivors.mercer.location = 'central-corridor';
    addCharacterMemory(state, 'ward', {
      kind: 'witnessed',
      source: 'witnessed',
      subject: 'laboratory-b',
      content: 'Ward saw the Laboratory B seal engage.',
      confidence: 90,
      importance: 80,
      verified: true,
      contradicted: false,
      characters: ['ward'],
    });
    state.nextEncounterAt = 1;
    const encountered = advanceSimulation(state, 2);

    expect(encountered.survivors.mercer.memoryEntries.some((memory) => memory.content.includes('Laboratory B seal'))).toBe(true);
    expect(encountered.events.some((event) => event.type === 'encounter')).toBe(true);
  });

  it('never shares private operator claims during an encounter', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.survivors.ward.location = 'central-corridor';
    state.survivors.mercer.location = 'central-corridor';
    addCharacterMemory(state, 'ward', {
      kind: 'operator_claim',
      source: 'operator',
      subject: 'operator',
      content: 'The operator privately claimed Ward approved the experiment.',
      confidence: 95,
      importance: 100,
      verified: false,
      contradicted: false,
      characters: ['ward'],
    });
    addCharacterMemory(state, 'ward', {
      kind: 'witnessed',
      source: 'witnessed',
      subject: 'laboratory-b',
      content: 'Ward saw the Laboratory B seal engage.',
      confidence: 90,
      importance: 80,
      verified: true,
      contradicted: false,
      characters: ['ward'],
    });
    state.nextEncounterAt = 1;
    const encountered = advanceSimulation(state, 2);

    expect(encountered.survivors.mercer.memoryEntries.some((memory) => memory.content.includes('privately claimed'))).toBe(false);
    expect(encountered.log.some((entry) => entry.text.includes('privately claimed'))).toBe(false);
    expect(encountered.survivors.mercer.memoryEntries.some((memory) => memory.content.includes('Laboratory B seal'))).toBe(true);
  });
});

describe('rescue and endings', () => {
  it('opens extraction before rescue and reaches successful evacuation', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.rescueSecondsRemaining = 130;
    for (const id of living) state.survivors[id].location = 'emergency-shelter';
    state = advanceSimulation(state, 20);
    expect(state.extractionOpen).toBe(true);

    for (const id of living) {
      state = applyResponse(state, id, 'Evacuate.', reply({ type: 'evacuate', target: 'emergency-shelter' })).state;
    }
    expect(state.ending).toBe('successful');
    expect(living.every((id) => state.survivors[id].evacuated)).toBe(true);
    expect(state.replay).toHaveLength(4);
    expect(state.replay[0].aiResponse?.action.type).toBe('evacuate');
  });

  it('reaches partial evacuation when rescue leaves with only some survivors', () => {
    let state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.rescueSecondsRemaining = 1;
    state.extractionOpen = true;
    state.survivors.mercer.location = 'emergency-shelter';
    state = applyResponse(state, 'mercer', 'Evacuate.', reply({ type: 'evacuate', target: 'emergency-shelter' })).state;
    state = advanceSimulation(state, 2);

    expect(state.ending).toBe('partial');
  });

  it('reaches dead air when rescue fails with no survivors extracted', () => {
    const state = createInitialState('11111111-1111-4111-8111-111111111111', provider);
    state.rescueSecondsRemaining = 1;
    const ended = advanceSimulation(state, 2);

    expect(ended.ending).toBe('dead-air');
  });
});
